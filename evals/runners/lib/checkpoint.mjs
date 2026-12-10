import {
  closeSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readFileSync,
  renameSync,
  statSync,
  truncateSync,
  unlinkSync,
  writeFileSync,
  writeSync,
} from "node:fs";
import { hostname as getHostname } from "node:os";
import { dirname } from "node:path";
import { sha256Json } from "./budget.mjs";

export const CHECKPOINT_SCHEMA_VERSION = 2;

export function makeStepKey({ caseId, model, mode, repetition, stage }) {
  return `${caseId}::${model}::${mode}::r${repetition}::${stage}`;
}

export function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error?.code === "EPERM") return true;
    return false;
  }
}

function appendJsonLineSync(filePath, record) {
  const line = `${JSON.stringify(record)}\n`;
  const fd = openSync(filePath, "a");
  try {
    writeSync(fd, line, null, "utf8");
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

function payloadFingerprint({ eventId, recordedAt, ...payload }) {
  return sha256Json(payload);
}

export function acquireCheckpointLock(checkpointPath, { runId, pidChecker = isProcessAlive, host = getHostname() }) {
  const lockPath = `${checkpointPath}.lock`;
  mkdirSync(dirname(lockPath), { recursive: true });
  let staleLockRecovered = null;

  for (let attempt = 0; attempt < 2; attempt++) {
    let fd;
    try {
      fd = openSync(lockPath, "wx");
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;

      let existing = null;
      try {
        existing = JSON.parse(readFileSync(lockPath, "utf8"));
      } catch {
        existing = null;
      }

      const sameHost = existing && typeof existing.hostname === "string" && existing.hostname === host;
      const deadPid = sameHost && Number.isInteger(existing.pid) && !pidChecker(existing.pid);

      if (deadPid && attempt === 0) {
        const staleTmp = `${lockPath}.stale.${runId}`;
        try {
          renameSync(lockPath, staleTmp);
          try {
            const moved = JSON.parse(readFileSync(staleTmp, "utf8"));
            if (moved?.runId === existing.runId && moved?.pid === existing.pid) {
              staleLockRecovered = {
                previousPid: existing.pid,
                previousRunId: existing.runId ?? null,
                previousStartedAt: existing.startedAt ?? null,
              };
            }
          } finally {
            try {
              unlinkSync(staleTmp);
            } catch {
              // Ignore if already removed.
            }
          }
          continue;
        } catch {
          // Another process raced for the stale lock; fall through to refusal on next check.
        }
      }

      const detail = existing
        ? ` (pid=${existing.pid ?? "desconhecido"}, host=${existing.hostname ?? "desconhecido"}, runId=${existing.runId ?? "desconhecido"}, startedAt=${existing.startedAt ?? "desconhecido"})`
        : "";
      throw new Error(`Checkpoint bloqueado por outra execução ativa ou lock de outro host/ilegível: ${lockPath}${detail}.`);
    }

    try {
      const payload = `${JSON.stringify({ pid: process.pid, hostname: host, runId, startedAt: new Date().toISOString() })}\n`;
      writeSync(fd, payload, null, "utf8");
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }

    let released = false;
    return {
      lockPath,
      staleLockRecovered,
      release() {
        if (released) return;
        released = true;
        try {
          const current = JSON.parse(readFileSync(lockPath, "utf8"));
          if (current.runId === runId) unlinkSync(lockPath);
        } catch {
          // Lock was already removed or unreadable.
        }
      },
    };
  }

  throw new Error(`Não foi possível adquirir lock exclusivo do checkpoint após tentativa de recuperação: ${lockPath}.`);
}

function diffCompatibilityScopes(expected = {}, actual = {}) {
  const keys = new Set([...Object.keys(expected ?? {}), ...Object.keys(actual ?? {})]);
  const mismatches = [];
  for (const key of [...keys].sort()) {
    if (JSON.stringify(expected?.[key]) !== JSON.stringify(actual?.[key])) {
      mismatches.push(key);
    }
  }
  return mismatches;
}

export function openCheckpoint({
  path,
  resume = false,
  runId,
  compatibilityFingerprint,
  compatibilityScope,
  configSummary,
}) {
  mkdirSync(dirname(path), { recursive: true });
  const lock = acquireCheckpointLock(path, { runId });

  const recovery = {
    resumed: Boolean(resume),
    staleLockRecovered: lock.staleLockRecovered,
    truncatedTrailingLine: false,
    duplicateEventsIgnored: 0,
    duplicateStepKeysIgnored: 0,
    recoveredCompletedSteps: 0,
    recoveredFailedSteps: 0,
    uncertainCalls: 0,
  };
  const completedSteps = new Map();
  const completedFingerprints = new Map();
  const failedSteps = [];
  const telemetryEvents = [];
  const seenEvents = new Map();
  const calls = new Map();
  const journaledSteps = new Set();
  let appendError = null;

  function registerRecord(record) {
    const fingerprint = payloadFingerprint(record);
    if (record.eventId && seenEvents.has(record.eventId)) {
      if (seenEvents.get(record.eventId) !== fingerprint) {
        throw new Error(`Checkpoint corrompido: registros conflitantes para o evento ${record.eventId}.`);
      }
      recovery.duplicateEventsIgnored++;
      return false;
    }

    if (typeof record.key !== "string" || !record.key) {
      throw new Error(`Registro de checkpoint inválido em ${path}.`);
    }
    if (record.type === "call" && typeof record.callId === "string" && record.callId && record.eventId
      && record.telemetry?.callsStarted === 1 && ["started", "settled"].includes(record.status)) {
      const previous = calls.get(record.callId);
      if ((record.status === "started" && previous)
        || (record.status === "settled" && (previous?.status !== "started" || previous.key !== record.key
          || previous.telemetry.role !== record.telemetry.role
          || previous.telemetry.requestedModel !== record.telemetry.requestedModel
          || previous.telemetry.retries !== record.telemetry.retries))) {
        throw new Error(`Checkpoint corrompido: sequência inválida para a chamada ${record.callId}.`);
      }
      calls.set(record.callId, record);
      journaledSteps.add(record.key);
    } else if (record.type === "step" && ["ok", "error"].includes(record.status)) {
      if (record.callTelemetryRecorded && !journaledSteps.has(record.key)) {
        throw new Error(`Checkpoint corrompido: telemetria de chamada ausente para a etapa ${record.key}.`);
      }
      if (record.status === "error") {
        failedSteps.push(record);
      } else if (completedSteps.has(record.key)) {
        if (completedFingerprints.get(record.key) !== fingerprint) {
          throw new Error(`Checkpoint corrompido: registros conflitantes para a mesma etapa ${record.key}.`);
        }
        recovery.duplicateStepKeysIgnored++;
        if (record.eventId) seenEvents.set(record.eventId, fingerprint);
        return false;
      } else {
        completedSteps.set(record.key, record);
        completedFingerprints.set(record.key, fingerprint);
      }
      if (!record.callTelemetryRecorded) telemetryEvents.push(record);
    } else {
      throw new Error(`Registro de checkpoint inválido em ${path}.`);
    }
    if (record.eventId) seenEvents.set(record.eventId, fingerprint);
    return true;
  }

  function checkpointHandle(header) {
    return {
      path, header, completedSteps, failedSteps, telemetryEvents, recovery,
      append(record) {
        if (appendError) throw appendError;
        if (!registerRecord(record)) return;
        try {
          appendJsonLineSync(path, record);
        } catch (error) {
          appendError = error;
          throw error;
        }
      },
      close() {
        lock.release();
      },
    };
  }

  try {
    const fileExists = existsSync(path);
    const fileSize = fileExists ? statSync(path).size : 0;

    if (!resume) {
      if (fileExists && fileSize > 0) {
        throw new Error(`Checkpoint já existe em ${path}. Use --resume para retomar ou informe outro arquivo em --checkpoint.`);
      }
      const header = {
        type: "header",
        schemaVersion: CHECKPOINT_SCHEMA_VERSION,
        runId,
        createdAt: new Date().toISOString(),
        compatibilityFingerprint,
        compatibilityScope,
        configSummary,
      };
      writeFileSync(path, "", "utf8");
      appendJsonLineSync(path, header);
      return checkpointHandle(header);
    }

    if (!fileExists || fileSize === 0) {
      throw new Error(`Checkpoint inexistente ou vazio para --resume: ${path}.`);
    }

    const rawBuffer = readFileSync(path);
    const rawText = rawBuffer.toString("utf8");
    const lines = rawText.split("\n");
    const hasTrailingNewline = rawText.endsWith("\n");
    if (hasTrailingNewline) lines.pop();

    if (lines.length === 0) {
      throw new Error(`Checkpoint vazio para --resume: ${path}.`);
    }

    const parsedRecords = [];
    let validPrefixBytes = 0;

    for (let index = 0; index < lines.length; index++) {
      const line = lines[index];
      const isLastLine = index === lines.length - 1;
      const lineBytes = Buffer.byteLength(line, "utf8") + (isLastLine && !hasTrailingNewline ? 0 : 1);

      if (!line.trim()) {
        if (isLastLine) continue;
        throw new Error(`Checkpoint corrompido: linha vazia inesperada na linha ${index + 1} de ${path}.`);
      }

      try {
        const parsed = JSON.parse(line);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          throw new Error("Registro JSON deve ser um objeto.");
        }
        parsedRecords.push(parsed);
        validPrefixBytes += lineBytes;
      } catch (error) {
        if (isLastLine && parsedRecords.length > 0) {
          recovery.truncatedTrailingLine = true;
          break;
        }
        throw new Error(`Checkpoint corrompido na linha ${index + 1} de ${path}: ${error.message}`);
      }
    }

    const header = parsedRecords[0];
    if (header?.type !== "header" || header.schemaVersion !== CHECKPOINT_SCHEMA_VERSION) {
      throw new Error(`Cabeçalho de checkpoint inválido ou versão incompatível em ${path}.`);
    }

    if (header.compatibilityFingerprint !== compatibilityFingerprint) {
      const mismatches = diffCompatibilityScopes(header.compatibilityScope, compatibilityScope);
      const detail = mismatches.length ? ` (${mismatches.join(", ")})` : "";
      throw new Error(`Checkpoint incompatível com a configuração atual${detail}. Inicie um novo checkpoint ou restaure a configuração original.`);
    }

    for (const record of parsedRecords.slice(1)) {
      if (record.type !== "resume") registerRecord(record);
    }
    for (const call of calls.values()) {
      if (call.status === "started") recovery.uncertainCalls++;
      telemetryEvents.push(call);
    }

    // Repair the tail only after verifying the header and all complete records.
    if (recovery.truncatedTrailingLine) {
      truncateSync(path, validPrefixBytes);
    } else if (!hasTrailingNewline) {
      const fd = openSync(path, "a");
      try {
        writeSync(fd, "\n", null, "utf8");
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    }

    recovery.recoveredCompletedSteps = completedSteps.size;
    recovery.recoveredFailedSteps = failedSteps.length;

    appendJsonLineSync(path, {
      type: "resume",
      runId,
      resumedAt: new Date().toISOString(),
      staleLockRecovered: recovery.staleLockRecovered,
      recoveredCompletedSteps: recovery.recoveredCompletedSteps,
      recoveredFailedSteps: recovery.recoveredFailedSteps,
      truncatedTrailingLine: recovery.truncatedTrailingLine,
      duplicateEventsIgnored: recovery.duplicateEventsIgnored,
      duplicateStepKeysIgnored: recovery.duplicateStepKeysIgnored,
      uncertainCalls: recovery.uncertainCalls,
    });

    return checkpointHandle(header);
  } catch (error) {
    lock.release();
    throw error;
  }
}
