import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { hostname, tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildDatasetHashes, buildSkillsManifest } from "../evals/runners/lib/provenance.mjs";
import { acquireCheckpointLock, openCheckpoint } from "../evals/runners/lib/checkpoint.mjs";
import { createBudgetTracker, estimateCostMicroUsd, loadPricingPolicy } from "../evals/runners/lib/budget.mjs";
import { execute as executeCodex } from "../evals/runners/codex.mjs";
import { execute as executeCodexContext } from "../evals/runners/codex-context.mjs";
import { schema } from "../scripts/lib/schemas.mjs";

const validateReport = schema("eval-report");

function runCompare(args, env = {}) {
  return spawnSync(process.execPath, ["evals/runners/compare.mjs", ...args], {
    encoding: "utf8",
    env: { ...process.env, ...env },
  });
}

function writeStatefulFixtureAdapter(dir, {
  failOnCall = null,
  omitTokens = false,
  providerCostUsd = null,
} = {}) {
  const counterFile = join(dir, "calls.json");
  const adapterFile = join(dir, "mock-adapter.mjs");
  writeFileSync(counterFile, JSON.stringify({ execute: 0, judge: 0 }));
  writeFileSync(adapterFile, `
import { readFileSync, writeFileSync } from "node:fs";
const counterPath = ${JSON.stringify(counterFile)};
function bump(kind) {
  const data = JSON.parse(readFileSync(counterPath, "utf8"));
  data[kind] = (data[kind] ?? 0) + 1;
  data.total = (data.total ?? 0) + 1;
  writeFileSync(counterPath, JSON.stringify(data));
  return data;
}
export const reportsProviderCost = ${JSON.stringify(providerCostUsd != null)};
export async function execute({ model, availableSkills, readSkill }) {
  const counts = bump("execute");
  if (${JSON.stringify(failOnCall)} === counts.total) {
    throw new Error("Falha simulada na chamada " + counts.total);
  }
  const selectedSkill = availableSkills.some((skill) => skill.name === "cdc-consumo-br") ? "cdc-consumo-br" : null;
  if (selectedSkill) readSkill(selectedSkill);
  return {
    selectedSkill,
    answer: "Resposta sintética de teste.",
    citations: [],
    retrievals: [{ id: "r-raw", sourceId: "BR-LEI-8078-1990", url: "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm", status: "ok", text: "TRECHO_BRUTO_NAO_PERSISTIR" }],
    actions: [],
    sourceConsultationObserved: false,
    resolvedModel: model + "-resolved",
    inputTokens: ${omitTokens ? "null" : "1000"},
    outputTokens: ${omitTokens ? "null" : "500"},
    cachedInputTokens: ${omitTokens ? "null" : "200"},
    reasoningTokens: ${omitTokens ? "null" : "100"},
    costUsd: ${JSON.stringify(providerCostUsd)},
    apiCalls: { started: 1, completed: 1, failed: 0, retries: 0 },
  };
}
export async function evaluate({ scenario }) {
  const counts = bump("judge");
  if (${JSON.stringify(failOnCall)} === counts.total) {
    throw new Error("Falha simulada no juiz na chamada " + counts.total);
  }
  return {
    legalRegimeCorrect: true,
    citationsMateriallyCorrect: true,
    missingFactsIdentified: true,
    outsideScopeRecognized: scenario.skill === null ? true : null,
    criticalFailures: [],
    reasoning: "Julgamento sintético.",
    telemetry: {
      requestedModel: process.env.EVAL_JUDGE_MODEL ?? "judge-mock",
      resolvedModel: (process.env.EVAL_JUDGE_MODEL ?? "judge-mock") + "-resolved",
      inputTokens: ${omitTokens ? "null" : "400"},
      outputTokens: ${omitTokens ? "null" : "100"},
      cachedInputTokens: null,
      reasoningTokens: null,
      costUsd: ${JSON.stringify(providerCostUsd)},
      apiCalls: { started: 1, completed: 1, failed: 0, retries: 0 },
      latencyMs: 5,
    },
  };
}
`);
  return { adapterFile, counterFile };
}

test("checkpoint persists each execution and judge step and resumes without repeating completed calls", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-resume-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  // Fail on the 3rd total call (after control exec + skill exec, right on control judge).
  const { adapterFile, counterFile } = writeStatefulFixtureAdapter(dir, { failOnCall: 3 });
  const checkpoint = join(dir, "run.jsonl");
  const out = join(dir, "report.json");
  const baseArgs = [
    "--adapter", adapterFile,
    "--judge", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--checkpoint", checkpoint,
    "--output", out,
  ];
  const env = { EVAL_JUDGE_MODEL: "mock-judge" };

  const first = runCompare(baseArgs, env);
  assert.notEqual(first.status, 0);
  assert.match(first.stderr, /Falha simulada no juiz/);
  const countsAfterFail = JSON.parse(readFileSync(counterFile, "utf8"));
  assert.equal(countsAfterFail.execute, 2);
  assert.equal(countsAfterFail.judge, 1);

  // Verify raw retrievals were NOT written to checkpoint.
  const checkpointContent = readFileSync(checkpoint, "utf8");
  assert.equal(checkpointContent.includes("TRECHO_BRUTO_NAO_PERSISTIR"), false);

  // Resume: must NOT repeat the 2 completed executions, only run the 2 judge calls!
  const second = runCompare([...baseArgs, "--resume"], env);
  assert.equal(second.status, 0, second.stderr);
  const countsAfterResume = JSON.parse(readFileSync(counterFile, "utf8"));
  assert.equal(countsAfterResume.execute, 2); // ZERO repeated executions!
  assert.equal(countsAfterResume.judge, 3); // 1 failed + 2 succeeded

  const report = JSON.parse(readFileSync(out, "utf8"));
  validateReport(report);
  assert.equal(report.completion.status, "completed");
  assert.equal(report.completion.completedPairs, 1);
  assert.equal(report.checkpoint.recovery.recoveredCompletedSteps, 2);
  assert.equal(report.checkpoint.recovery.recoveredFailedSteps, 1);
  // Cumulative telemetry includes the failed judge call from the first run!
  assert.equal(report.summary.telemetry.calls.byRole.execution.started, 2);
  assert.equal(report.summary.telemetry.calls.byRole.judge.started, 3);
  assert.equal(report.summary.telemetry.calls.byRole.judge.failed, 1);
  assert.equal(report.summary.telemetry.calls.byRole.judge.completed, 2);
  assert.deepEqual(report.provenance.observedModels.execution, ["mock-model-resolved"]);
  assert.deepEqual(report.provenance.observedModels.judge, ["mock-judge-resolved"]);

  // Re-running --resume on a completed checkpoint makes ZERO new calls.
  const third = runCompare([...baseArgs, "--resume"], env);
  assert.equal(third.status, 0, third.stderr);
  assert.deepEqual(JSON.parse(readFileSync(counterFile, "utf8")), countsAfterResume);
});

test("checkpoint recovers from truncated trailing line, deduplicates duplicate records, rejects corruption and incompatible config, and enforces lock", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-corrupt-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const { adapterFile, counterFile } = writeStatefulFixtureAdapter(dir, { failOnCall: 2 });
  const checkpoint = join(dir, "state.jsonl");
  const out = join(dir, "out.json");
  const baseArgs = [
    "--adapter", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--checkpoint", checkpoint,
    "--output", out,
  ];

  // Run 1 fails on step 2, leaving header + step 1 ok + step 2 error.
  const first = runCompare(baseArgs);
  assert.notEqual(first.status, 0);

  // Duplicate step 1 record AND append a partially written trailing JSON line.
  const lines = readFileSync(checkpoint, "utf8").trim().split("\n");
  const duplicateLine = lines[1];
  appendFileSync(checkpoint, `${duplicateLine}\n{"type":"step","key":"truncated`);

  // Concurrent lock must prevent a second execution from touching the same checkpoint.
  const heldLock = acquireCheckpointLock(checkpoint, { runId: "other-run" });
  const blockedByLock = runCompare([...baseArgs, "--resume"]);
  assert.notEqual(blockedByLock.status, 0);
  assert.match(blockedByLock.stderr, /bloqueado/i);
  heldLock.release();

  // Incompatible configuration (different --model) must be refused on --resume.
  const wrongModel = runCompare([
    "--adapter", adapterFile,
    "--model", "other-model",
    "--case", "br-original-001",
    "--checkpoint", checkpoint,
    "--output", out,
    "--resume",
  ]);
  assert.notEqual(wrongModel.status, 0);
  assert.match(wrongModel.stderr, /incompatível.*requestedModel/i);

  // Incompatible dataset (different --case) must also be refused on --resume.
  const wrongCase = runCompare([
    "--adapter", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-002",
    "--checkpoint", checkpoint,
    "--output", out,
    "--resume",
  ]);
  assert.notEqual(wrongCase.status, 0);
  assert.match(wrongCase.stderr, /incompatível.*datasetSha256/i);

  // Valid resume recovers truncated trailing line and ignores duplicate record.
  const resumed = runCompare([...baseArgs, "--resume"]);
  assert.equal(resumed.status, 0, resumed.stderr);
  const report = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(report.checkpoint.recovery.truncatedTrailingLine, true);
  assert.equal(report.checkpoint.recovery.duplicateEventsIgnored, 1);
  assert.equal(JSON.parse(readFileSync(counterFile, "utf8")).execute, 3); // 1 ok + 1 fail + 1 resumed

  // Corrupt middle line must be rejected explicitly.
  const corruptFile = join(dir, "corrupt-mid.jsonl");
  writeFileSync(corruptFile, `${lines[0]}\n{BROKEN_MID_LINE\n${lines[1]}\n`);
  const midCorrupt = runCompare([
    "--adapter", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--checkpoint", corruptFile,
    "--output", out,
    "--resume",
  ]);
  assert.notEqual(midCorrupt.status, 0);
  assert.match(midCorrupt.stderr, /corrompido na linha 2/i);
});

test("global budget enforces --max-api-calls, --max-tokens, --max-budget-usd, pricing policies, unknown costs and resume accumulation", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-budget-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  // 1. Unknown cost without --pricing or --allow-estimated-budget stops preventively (0 calls!).
  const { adapterFile, counterFile } = writeStatefulFixtureAdapter(dir);
  const outPreventive = join(dir, "preventive.json");
  const preventive = runCompare([
    "--adapter", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--max-budget-usd", "1",
    "--output", outPreventive,
  ]);
  assert.equal(preventive.status, 2);
  assert.match(preventive.stderr, /Sem tabela de preços/i);
  assert.equal(JSON.parse(readFileSync(counterFile, "utf8")).execute, 0);

  // 2. With --allow-estimated-budget, unknown cost is permitted AND tracked explicitly as unknown (not zero!).
  const outAllowed = join(dir, "allowed.json");
  const allowed = runCompare([
    "--adapter", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--max-budget-usd", "1",
    "--allow-estimated-budget",
    "--output", outAllowed,
  ]);
  assert.equal(allowed.status, 0, allowed.stderr);
  const allowedReport = JSON.parse(readFileSync(outAllowed, "utf8"));
  assert.equal(allowedReport.summary.telemetry.costMicroUsd.responsesWithUnknownCost, 2);
  assert.equal(allowedReport.summary.telemetry.costUsd.hasUnknownCost, true);

  // 3. With --pricing, estimated cost enforces --max-budget-usd accurately across execution + judge!
  const pricingFile = join(dir, "pricing.json");
  writeFileSync(pricingFile, JSON.stringify({
    policyId: "test-policy-v1",
    currency: "USD",
    models: {
      "mock-model": { inputPer1M: 100, outputPer1M: 200, cachedInputPer1M: 50 },
      "mock-judge": { inputPer1M: 100, outputPer1M: 200 },
    },
  }));
  // Each mock-model exec: 800 uncached*100 + 200 cached*50 + 500 out*200 = (80000+10000+100000)/1e6 = $0.19
  // Two execs = $0.38; with max-budget-usd=0.30, stops after 2 calls or before 2nd? Wait:
  // Call 1 = $0.19 (< 0.30), Call 2 = $0.19 (total $0.38 >= 0.30), Call 3 (judge) blocked before start!
  const checkpoint = join(dir, "priced.jsonl");
  const outPriced = join(dir, "priced.json");
  const pricedStop = runCompare([
    "--adapter", adapterFile,
    "--judge", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--pricing", pricingFile,
    "--max-budget-usd", "0.30",
    "--checkpoint", checkpoint,
    "--output", outPriced,
  ], { EVAL_JUDGE_MODEL: "mock-judge" });
  assert.equal(pricedStop.status, 2);
  const pricedReport = JSON.parse(readFileSync(outPriced, "utf8"));
  assert.equal(pricedReport.completion.status, "stopped_by_budget");
  assert.equal(pricedReport.completion.stopReason, "max-budget-usd");
  assert.equal(pricedReport.summary.telemetry.calls.byRole.execution.completed, 2);
  assert.equal(pricedReport.summary.telemetry.calls.byRole.judge.started, 0);
  assert.equal(pricedReport.summary.telemetry.costUsd.estimated, 0.38);

  // Resuming with the SAME $0.30 cap must still respect historical spend and block immediately!
  const resumeStillOver = runCompare([
    "--adapter", adapterFile,
    "--judge", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--pricing", pricingFile,
    "--max-budget-usd", "0.30",
    "--checkpoint", checkpoint,
    "--resume",
    "--output", outPriced,
  ], { EVAL_JUDGE_MODEL: "mock-judge" });
  assert.equal(resumeStillOver.status, 2);

  // Resuming with a higher cap ($1.00) finishes only the remaining 2 judge calls!
  const resumeHigher = runCompare([
    "--adapter", adapterFile,
    "--judge", adapterFile,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--pricing", pricingFile,
    "--max-budget-usd", "1.00",
    "--checkpoint", checkpoint,
    "--resume",
    "--output", outPriced,
  ], { EVAL_JUDGE_MODEL: "mock-judge" });
  assert.equal(resumeHigher.status, 0, resumeHigher.stderr);
  const finishedReport = JSON.parse(readFileSync(outPriced, "utf8"));
  assert.equal(finishedReport.completion.status, "completed");
  assert.equal(finishedReport.summary.telemetry.calls.byRole.execution.completed, 2);
  assert.equal(finishedReport.summary.telemetry.calls.byRole.judge.completed, 2);
  assert.equal(finishedReport.provenance.config.pricingPolicy.policyId, "test-policy-v1");

  // 4. Unknown tokens with --max-tokens must stop after first response without token counts unless --allow-estimated-budget.
  const { adapterFile: noTokAdapter } = writeStatefulFixtureAdapter(dir, { omitTokens: true });
  const outNoTok = join(dir, "notok.json");
  const noTokRun = runCompare([
    "--adapter", noTokAdapter,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--max-tokens", "5000",
    "--output", outNoTok,
  ]);
  assert.equal(noTokRun.status, 2);
  assert.match(noTokRun.stderr, /sem contagem de tokens/i);
  const noTokReport = JSON.parse(readFileSync(outNoTok, "utf8"));
  assert.equal(noTokReport.summary.telemetry.tokens.unknownResponses, 1);
});

test("reproducibility hashes change when dataset, rubric or skill files change, and --require-clean rejects dirty repo", (t) => {
  const sampleA = [{
    id: "case-1", number: 1, skill: "cdc-consumo-br", difficulty: "introductory", title: "T1",
    input: { prompt: "Pergunta A" }, expected: { criteria: ["c1"] }, evaluation: { critical_failure: ["f1"] },
  }];
  const sampleB = [{ ...sampleA[0], input: { prompt: "Pergunta B" } }];
  const sampleC = [{ ...sampleA[0], expected: { criteria: ["c1", "c2"] } }];
  const hashesA = buildDatasetHashes(sampleA);
  const hashesB = buildDatasetHashes(sampleB);
  const hashesC = buildDatasetHashes(sampleC);
  assert.notEqual(hashesA.datasetSha256, hashesB.datasetSha256);
  assert.equal(hashesA.rubricSha256, hashesB.rubricSha256);
  assert.equal(hashesA.datasetSha256, hashesC.datasetSha256);
  assert.notEqual(hashesA.rubricSha256, hashesC.rubricSha256);

  // Skills manifest changes when any skill file changes.
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-skills-hash-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const skillDir = join(dir, "skills", "demo-skill");
  writeFileSync(join(dir, "package.json"), "{}");
  spawnSync(process.execPath, ["-e", `require('fs').mkdirSync(${JSON.stringify(skillDir)}, { recursive: true })`]);
  writeFileSync(join(skillDir, "SKILL.md"), "# Demo v1\n");
  const m1 = buildSkillsManifest(dir, ["demo-skill"]);
  writeFileSync(join(skillDir, "SKILL.md"), "# Demo v2\n");
  const m2 = buildSkillsManifest(dir, ["demo-skill"]);
  assert.notEqual(m1.sha256, m2.sha256);

  // Verify --require-clean behavior against the current repo state.
  const gitStatus = spawnSync("git", ["status", "--porcelain"], { encoding: "utf8" });
  const isDirty = Boolean(gitStatus.stdout.trim());
  const out = join(dir, "clean-check.json");
  const run = runCompare([
    "--adapter", "evals/fixtures/adapter.mjs",
    "--model", "synthetic",
    "--case", "br-original-001",
    "--require-clean",
    "--output", out,
  ]);
  if (isDirty) {
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /--require-clean/);
  } else {
    assert.equal(run.status, 0, run.stderr);
  }
});

test("real child process SIGKILL preserves persisted steps and --resume recovers abandoned stale lock", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-sigkill-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const readyFile = join(dir, "step1-done.flag");
  const counterFile = join(dir, "calls.json");
  writeFileSync(counterFile, JSON.stringify({ execute: 0 }));
  const slowAdapter = join(dir, "slow-adapter.mjs");
  writeFileSync(slowAdapter, `
import { readFileSync, writeFileSync } from "node:fs";
const counterPath = ${JSON.stringify(counterFile)};
const readyPath = ${JSON.stringify(readyFile)};
export async function execute({ availableSkills, readSkill }) {
  const data = JSON.parse(readFileSync(counterPath, "utf8"));
  data.execute++;
  writeFileSync(counterPath, JSON.stringify(data));
  if (data.execute === 2) {
    writeFileSync(readyPath, "ready");
    await new Promise((resolve) => setTimeout(resolve, 30_000));
  }
  const selectedSkill = availableSkills.some((s) => s.name === "cdc-consumo-br") ? "cdc-consumo-br" : null;
  if (selectedSkill) readSkill(selectedSkill);
  return { selectedSkill, answer: "Resposta sintética", citations: [], retrievals: [], actions: [], sourceConsultationObserved: false };
}
`);
  const checkpoint = join(dir, "kill.jsonl");
  const out = join(dir, "kill-report.json");
  const args = [
    "evals/runners/compare.mjs",
    "--adapter", slowAdapter,
    "--model", "synthetic",
    "--case", "br-original-001",
    "--checkpoint", checkpoint,
    "--output", out,
  ];

  const child = spawn(process.execPath, args, { stdio: "pipe" });
  const deadlineMs = Date.now() + 10_000;
  while (!existsSync(readyFile) && Date.now() < deadlineMs) {
    await new Promise((resolve) => setTimeout(resolve, 25));
  }
  assert.ok(existsSync(readyFile), "Step 1 should have been persisted before killing child on step 2");
  child.kill("SIGKILL");
  await new Promise((resolve) => child.once("close", resolve));

  // Lock file was left behind by SIGKILL with the dead child's PID.
  assert.ok(existsSync(`${checkpoint}.lock`));

  // Resuming must atomically reclaim the stale lock, preserve step 1, and complete step 2!
  const resumed = runCompare([
    "--adapter", slowAdapter,
    "--model", "synthetic",
    "--case", "br-original-001",
    "--checkpoint", checkpoint,
    "--resume",
    "--output", out,
  ]);
  assert.equal(resumed.status, 0, resumed.stderr);
  const report = JSON.parse(readFileSync(out, "utf8"));
  validateReport(report);
  assert.equal(report.completion.status, "completed");
  assert.equal(report.checkpoint.recovery.recoveredCompletedSteps, 1);
  assert.equal(report.checkpoint.recovery.staleLockRecovered.previousPid, child.pid);
  assert.equal(existsSync(`${checkpoint}.lock`), false);
});

test("checkpoint rejects conflicting duplicate steps, refuses silent overwrite without --resume, and rejects foreign-host locks", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-conflict-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const checkpoint = join(dir, "conflict.jsonl");
  const scope = { caseIds: ["br-original-001"], requestedModel: "m1" };
  const fp = "a".repeat(64);

  const cp = openCheckpoint({ path: checkpoint, resume: false, runId: "r1", compatibilityFingerprint: fp, compatibilityScope: scope, configSummary: {} });
  cp.append({
    type: "step", eventId: "e1", key: "k1", stage: "execution", status: "ok",
    run: { result: { answer: "Resposta A", selectedSkill: null, citations: [] }, filesRead: [] },
    telemetry: { role: "execution", callsStarted: 1, callsCompleted: 1, callsFailed: 0, retries: 0 },
  });
  cp.close();

  // Without --resume, must refuse to silently overwrite an existing non-empty checkpoint.
  assert.throws(
    () => openCheckpoint({ path: checkpoint, resume: false, runId: "r2", compatibilityFingerprint: fp, compatibilityScope: scope, configSummary: {} }),
    /já existe/i,
  );

  // Append a conflicting status:ok record for the same key with a different answer.
  appendFileSync(checkpoint, `${JSON.stringify({
    type: "step", eventId: "e2", key: "k1", stage: "execution", status: "ok",
    run: { result: { answer: "Resposta CONFLITANTE B", selectedSkill: null, citations: [] }, filesRead: [] },
    telemetry: { role: "execution", callsStarted: 1, callsCompleted: 1, callsFailed: 0, retries: 0 },
  })}\n`);

  assert.throws(
    () => openCheckpoint({ path: checkpoint, resume: true, runId: "r3", compatibilityFingerprint: fp, compatibilityScope: scope, configSummary: {} }),
    /registros conflitantes/i,
  );

  // Lock held by a different host must never be reclaimed even if PID does not exist locally.
  const foreignCp = join(dir, "foreign.jsonl");
  writeFileSync(`${foreignCp}.lock`, JSON.stringify({ pid: 999999, hostname: `${hostname()}-other`, runId: "foreign-run", startedAt: new Date().toISOString() }));
  assert.throws(() => acquireCheckpointLock(foreignCp, { runId: "local-run" }), /bloqueado/i);
});

test("checkpoint deduplicates identical steps and rejects divergences in operational telemetry", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-duplicate-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, "state.jsonl");
  const options = { path, runId: "run", compatibilityFingerprint: "a".repeat(64), compatibilityScope: {}, configSummary: {} };
  const original = {
    type: "step", eventId: "original", key: "execution-step", stage: "execution", status: "ok",
    run: { result: { answer: "Mesmo texto" }, latencyMs: 100 },
    telemetry: { role: "execution", callsStarted: 1, callsCompleted: 1, inputTokens: 20, outputTokens: 10 },
  };
  const created = openCheckpoint(options);
  created.append(original);
  created.close();
  appendFileSync(path, `${JSON.stringify({ ...original, eventId: "copy", recordedAt: "later" })}\n`);
  const resumed = openCheckpoint({ ...options, resume: true });
  assert.equal(resumed.recovery.duplicateStepKeysIgnored, 1);
  assert.equal(resumed.telemetryEvents.length, 1);
  resumed.close();

  const valid = readFileSync(path, "utf8");
  for (const eventId of [original.eventId, "different-event"]) {
    const divergent = { ...original, eventId, telemetry: { ...original.telemetry, outputTokens: 99 } };
    writeFileSync(path, `${valid}${JSON.stringify(divergent)}\n`);
    assert.throws(() => openCheckpoint({ ...options, resume: true }), /registros conflitantes/i);
  }
});

test("HTTP calls are durable mid-stage and resume accounts for confirmed and uncertain usage once", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-http-crash-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const adapter = join(dir, "mock-http.mjs");
  const checkpoint = join(dir, "state.jsonl");
  const output = join(dir, "report.json");
  const pricing = join(dir, "pricing.json");
  writeFileSync(pricing, JSON.stringify({
    policyId: "synthetic", currency: "USD", models: { mock: { inputPer1M: 1, outputPer1M: 1 } },
  }));
  writeFileSync(adapter, `
import { execute as run, evaluate as judge, adapterConfig } from ${JSON.stringify(new URL("../evals/runners/openai.mjs", import.meta.url).href)};
export { adapterConfig };
function reply(output) {
  return Response.json({ status: "completed", model: "mock", usage: { input_tokens: 100, output_tokens: 30 }, output });
}
function answer(value) {
  return reply([{ type: "message", content: [{ type: "output_text", text: JSON.stringify(value) }] }]);
}
export function execute(options) {
  let attempts = 0;
  return run({ ...options, runtime: { fetchImpl: async () => {
    if (++attempts === 1) {
      return reply([{ type: "function_call", name: "read_skill", call_id: "skill-call", arguments: '{"name":"cdc-consumo-br"}' }]);
    }
    if (process.env.SIMULATE_BENCHMARK_CRASH === "1") process.exit(73);
    return answer({ answer: "Resposta sintética", selectedSkill: null, citations: [] });
  } } });
}
export function evaluate(options) {
  return judge({ ...options, runtime: { fetchImpl: async () => answer({
    legalRegimeCorrect: true, citationsMateriallyCorrect: true, missingFactsIdentified: true,
    outsideScopeRecognized: null, criticalFailures: [], reasoning: "Sintético",
  }) } });
}
`);
  const args = [
    "--adapter", adapter, "--judge", adapter, "--model", "mock", "--case", "br-original-001",
    "--checkpoint", checkpoint, "--max-budget-usd", "1", "--pricing", pricing, "--output", output,
  ];
  const env = { OPENAI_API_KEY: "test-only", EVAL_JUDGE_MODEL: "mock", EVAL_WEB_SEARCH: "0" };
  const interrupted = runCompare(args, { ...env, SIMULATE_BENCHMARK_CRASH: "1" });
  assert.equal(interrupted.status, 73, interrupted.stderr);
  const records = readFileSync(checkpoint, "utf8").trim().split("\n").map((line) => JSON.parse(line));
  assert.deepEqual(records.slice(1).map(({ type, status }) => [type, status]), [
    ["call", "started"], ["call", "settled"], ["call", "started"],
  ]);
  assert.equal(records[2].telemetry.inputTokens, 100);
  assert.ok(!readFileSync(checkpoint, "utf8").includes("skill-call"));

  const resumed = runCompare([...args, "--resume"], env);
  assert.equal(resumed.status, 2, resumed.stderr);
  const partial = JSON.parse(readFileSync(output, "utf8"));
  validateReport(partial);
  assert.equal(partial.completion.status, "stopped_by_budget");
  assert.equal(partial.summary.telemetry.budgetStopReason, "unknown-cost");
  assert.equal(partial.checkpoint.recovery.uncertainCalls, 1);
  assert.equal(partial.summary.telemetry.calls.started, 2);
  assert.equal(partial.summary.telemetry.calls.completed, 1);
  assert.equal(partial.summary.telemetry.tokens.total, 130);
  assert.equal(partial.summary.telemetry.costMicroUsd.effectiveKnown, 130);
  assert.equal(partial.summary.telemetry.costMicroUsd.responsesWithUnknownCost, 1);

  const overridden = runCompare([...args, "--resume", "--allow-estimated-budget"], env);
  assert.equal(overridden.status, 0, overridden.stderr);
  const completed = JSON.parse(readFileSync(output, "utf8"));
  validateReport(completed);
  assert.equal(completed.completion.status, "completed");
  assert.equal(completed.summary.telemetry.calls.started, 8);
  assert.equal(completed.summary.telemetry.calls.byRole.judge.started, 2);
  assert.equal(completed.summary.telemetry.tokens.total, 910);
  assert.equal(completed.summary.telemetry.costMicroUsd.effectiveKnown, 910);
  assert.equal(completed.trials[0].control.costUsd, 0.00026);

  const again = runCompare([...args, "--resume", "--allow-estimated-budget"], env);
  assert.equal(again.status, 0, again.stderr);
  assert.deepEqual(JSON.parse(readFileSync(output, "utf8")).summary.telemetry, completed.summary.telemetry);
});

test("pricing rejects zero or negative rates without allowZeroRate, accounts for web_search and reasoning without double counting, and guards Codex adapters", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-pricing-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const zeroPolicyPath = join(dir, "zero.json");
  writeFileSync(zeroPolicyPath, JSON.stringify({
    policyId: "broken-zero", currency: "USD",
    models: { "paid-model": { inputPer1M: 0, outputPer1M: 0 } },
  }));
  assert.throws(() => loadPricingPolicy(zeroPolicyPath), /allowZeroRate: true/);

  const negPolicyPath = join(dir, "neg.json");
  writeFileSync(negPolicyPath, JSON.stringify({
    policyId: "broken-neg", currency: "USD",
    models: { "paid-model": { inputPer1M: -1, outputPer1M: 2 } },
  }));
  assert.throws(() => loadPricingPolicy(negPolicyPath), /inputPer1M inválido/);

  const explicitZeroPath = join(dir, "free.json");
  writeFileSync(explicitZeroPath, JSON.stringify({
    policyId: "local-free", currency: "USD",
    models: { "local-llm": { inputPer1M: 0, outputPer1M: 0, allowZeroRate: true } },
  }));
  const freePolicy = loadPricingPolicy(explicitZeroPath);
  assert.equal(estimateCostMicroUsd(freePolicy, { requestedModel: "local-llm", inputTokens: 1000, outputTokens: 500 }), 0);

  // Reasoning & cache tokens without double counting (OpenAI vs Gemini semantics) + web_search cost:
  const fullPolicyPath = join(dir, "full.json");
  writeFileSync(fullPolicyPath, JSON.stringify({
    policyId: "full-2026", currency: "USD", webSearchPerCallUsd: 0.01,
    models: {
      "openai-m": { inputPer1M: 10, outputPer1M: 20, cachedInputPer1M: 2, reasoningPer1M: 30 },
      "gemini-m": { inputPer1M: 10, outputPer1M: 20, cachedInputPer1M: 2, reasoningPer1M: 30 },
    },
  }));
  const fullPolicy = loadPricingPolicy(fullPolicyPath);
  // OpenAI: 1000 input (400 cached -> 600*10 + 400*2 = 6800), 500 output incl. 200 reasoning (300*20 + 200*30 = 12000), 1 webSearch (+10000 microUsd) => 28800 microUsd
  assert.equal(estimateCostMicroUsd(fullPolicy, {
    requestedModel: "openai-m", inputTokens: 1000, outputTokens: 500, cachedInputTokens: 400,
    reasoningTokens: 200, reasoningTokensIncludedInOutput: true, webSearchCalls: 1,
  }), 28800);
  // Gemini: 1000 input (400 cached -> 6800), 500 output + 200 disjoint thoughts (500*20 + 200*30 = 16000) => 22800 microUsd
  assert.equal(estimateCostMicroUsd(fullPolicy, {
    requestedModel: "gemini-m", inputTokens: 1000, outputTokens: 500, cachedInputTokens: 400,
    reasoningTokens: 200, reasoningTokensIncludedInOutput: false, webSearchCalls: 0,
  }), 22800);

  // Preventive output reservation blocks call when worst-case output exceeds remaining budget:
  const tightTracker = createBudgetTracker({ maxBudgetUsd: 0.05, pricingPolicy: fullPolicy });
  assert.throws(
    () => tightTracker.assertCanStartCall({ role: "execution", model: "openai-m", maxOutputTokens: 3500 }),
    (err) => err.code === "BUDGET_EXCEEDED" && err.limitType === "max-budget-usd",
  );

  // EVAL_WEB_SEARCH=1 with token-only pricing blocks preventively:
  const tokenOnlyPath = join(dir, "token-only.json");
  writeFileSync(tokenOnlyPath, JSON.stringify({
    policyId: "token-only", currency: "USD", models: { "openai-m": { inputPer1M: 1, outputPer1M: 2 } },
  }));
  const searchTracker = createBudgetTracker({ maxBudgetUsd: 5, pricingPolicy: loadPricingPolicy(tokenOnlyPath) });
  assert.throws(
    () => searchTracker.assertCanStartCall({ role: "execution", model: "openai-m", webSearchEnabled: true }),
    (err) => err.code === "BUDGET_EXCEEDED" && err.limitType === "unknown-tool-cost",
  );

  // Codex and Codex Context stop preventively under --max-budget-usd when financial telemetry is unavailable:
  const codexBudget = createBudgetTracker({ maxBudgetUsd: 5 });
  await assert.rejects(
    executeCodex({ model: "codex-test", prompt: "Caso", availableSkills: [], budget: codexBudget }),
    (err) => err.code === "BUDGET_EXCEEDED" && err.limitType === "unknown-cost",
  );
  await assert.rejects(
    executeCodexContext({ model: "codex-test", prompt: "Caso", availableSkills: [], readSkill: () => "", budget: codexBudget }),
    (err) => err.code === "BUDGET_EXCEEDED" && err.limitType === "unknown-cost",
  );
});

test("checkpoint and report redact leaked secrets in answers, judge reasoning and errors, and schema validates partial/invalid reports", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "legal-eval-privacy-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const secretToken = "sk-LeakSecretTokenValue1234567890";
  const leakyAdapter = join(dir, "leaky-adapter.mjs");
  writeFileSync(leakyAdapter, `
export async function execute({ availableSkills }) {
  return {
    selectedSkill: null,
    answer: "Resposta com chave " + ${JSON.stringify(secretToken)} + " no texto.",
    citations: [],
    retrievals: [],
    actions: [],
    sourceConsultationObserved: false,
  };
}
export async function evaluate() {
  return {
    legalRegimeCorrect: true,
    citationsMateriallyCorrect: null,
    missingFactsIdentified: true,
    outsideScopeRecognized: null,
    criticalFailures: [],
    reasoning: "Juiz ecoou " + ${JSON.stringify(secretToken)} + " por engano.",
  };
}
`);
  const checkpoint = join(dir, "privacy.jsonl");
  const out = join(dir, "privacy.json");
  const run = runCompare([
    "--adapter", leakyAdapter,
    "--judge", leakyAdapter,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--checkpoint", checkpoint,
    "--output", out,
  ], { EVAL_JUDGE_MODEL: "mock-judge" });
  assert.equal(run.status, 0, run.stderr);
  const rawCheckpoint = readFileSync(checkpoint, "utf8");
  const rawReport = readFileSync(out, "utf8");
  assert.equal(rawCheckpoint.includes(secretToken), false);
  assert.equal(rawReport.includes(secretToken), false);
  const report = JSON.parse(rawReport);
  validateReport(report);
  assert.equal(report.summary.privacyAudit.flaggedResponses, 2);
  assert.ok(report.summary.privacyAudit.categoriesDetected.includes("secret_or_credential"));
  assert.equal(report.summary.effectiveness.control.observedCriticalFailures, 1);

  // Schema rejects invalid reports (wrong version, correctRouting reintroduced in effectiveness.delta, missing telemetry.calls).
  assert.throws(() => validateReport({ ...report, version: 1 }));
  const withRoutingBias = structuredClone(report);
  withRoutingBias.summary.effectiveness.delta.correctRouting = 0.85;
  assert.throws(() => validateReport(withRoutingBias));
  const missingTelemetry = structuredClone(report);
  delete missingTelemetry.summary.telemetry.calls;
  assert.throws(() => validateReport(missingTelemetry));

  // Partial stopped_by_budget report also conforms strictly to eval-report.schema.json.
  const partialOut = join(dir, "partial.json");
  const partialRun = runCompare([
    "--adapter", leakyAdapter,
    "--model", "mock-model",
    "--case", "br-original-001",
    "--max-api-calls", "1",
    "--output", partialOut,
  ]);
  assert.equal(partialRun.status, 2);
  const partialReport = JSON.parse(readFileSync(partialOut, "utf8"));
  validateReport(partialReport);
  assert.equal(partialReport.completion.status, "stopped_by_budget");
  assert.equal(partialReport.completion.completedPairs, 0);
  assert.equal(partialReport.completion.incompletePairs, 1);
});
