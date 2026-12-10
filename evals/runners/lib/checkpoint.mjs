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

function stepPayloadFingerprint(record) {
  if (record.stage === "execution") {
    return sha256Json({
      answer: record.run?.result?.answer ?? null,
      selectedSkill: record.run?.result?.selectedSkill ?? null,
      citations: record.run?.result?.citations ?? [],
      filesRead: record.run?.filesRead ?? [],
    });
  }
  if (record.stage === "judge") {
    return sha256Json(record.assessment ?? null);
  }
  return sha256Json(record);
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
  };
  const completedSteps = new Map();
  const completedFingerprints = new Map();
  const failedSteps = [];
  const telemetryEvents = [];
  const seenEventIds = new Set();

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
      return {
        path,
        header,
        completedSteps,
        failedSteps,
        telemetryEvents,
        recovery,
        append(record) {
          appendJsonLineSync(path, record);
          if (record.type === "step") {
            if (record.eventId) seenEventIds.add(record.eventId);
            if (record.status === "ok" && !completedSteps.has(record.key)) {
              completedSteps.set(record.key, record);
              completedFingerprints.set(record.key, stepPayloadFingerprint(record));
            } else if (record.status === "error") {
              failedSteps.push(record);
            }
          }
        },
        close() {
          lock.release();
        },
      };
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

    // Mutate file on disk only AFTER verifying header and compatibility.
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

    for (let i = 1; i < parsedRecords.length; i++) {
      const record = parsedRecords[i];
      if (record.type === "resume") continue;
      if (record.type !== "step" || typeof record.key !== "string" || !["ok", "error"].includes(record.status)) {
        throw new Error(`Registro de checkpoint inválido no índice ${i + 1} de ${path}.`);
      }
      if (record.eventId && seenEventIds.has(record.eventId)) {
        recovery.duplicateEventsIgnored++;
        continue;
      }
      if (record.eventId) seenEventIds.add(record.eventId);

      telemetryEvents.push(record);
      if (record.status === "ok") {
        const fingerprint = stepPayloadFingerprint(record);
        if (completedSteps.has(record.key)) {
          if (completedFingerprints.get(record.key) !== fingerprint) {
            throw new Error(`Checkpoint corrompido: registros conflitantes para a mesma etapa ${record.key}.`);
          }
          recovery.duplicateStepKeysIgnored++;
          continue;
        }
        completedSteps.set(record.key, record);
        completedFingerprints.set(record.key, fingerprint);
      } else {
        failedSteps.push(record);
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
    });

    return {
      path,
      header,
      completedSteps,
      failedSteps,
      telemetryEvents,
      recovery,
      append(record) {
        appendJsonLineSync(path, record);
        if (record.type === "step") {
          if (record.eventId) seenEventIds.add(record.eventId);
          if (record.status === "ok" && !completedSteps.has(record.key)) {
            completedSteps.set(record.key, record);
            completedFingerprints.set(record.key, stepPayloadFingerprint(record));
          } else if (record.status === "error") {
            failedSteps.push(record);
          }
        }
      },
      close() {
        lock.release();
      },
    };
  } catch (error) {
    lock.release();
    throw error;
  }
}
