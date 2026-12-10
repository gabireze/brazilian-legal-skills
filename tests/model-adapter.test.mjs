import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { execute, evaluate as evaluateOpenAi } from "../evals/runners/openai.mjs";
import { execute as executeGemini, evaluate as evaluateGemini } from "../evals/runners/gemini.mjs";
import { fetchJsonWithRetry, parseRetryAfterMs } from "../evals/runners/lib/retry.mjs";
import { createBudgetTracker } from "../evals/runners/lib/budget.mjs";
import { pairedSummary } from "../evals/runners/paired-summary.mjs";
import { schema } from "../scripts/lib/schemas.mjs";

const validateReport = schema("eval-report");

function mockFetch(t, fetchImpl) {
  const original = Object.getOwnPropertyDescriptor(globalThis, "fetch");
  Object.defineProperty(globalThis, "fetch", { configurable: true, writable: true, value: fetchImpl });
  t.after(() => Object.defineProperty(globalThis, "fetch", original));
}

function setEnvTemp(t, vars) {
  const previous = {};
  for (const [key, value] of Object.entries(vars)) {
    previous[key] = process.env[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  t.after(() => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
}

test("uses identical model tools, replays stateless function calls and captures detailed telemetry", async (t) => {
  const payloads = [];
  const usage = {
    input_tokens: 20,
    output_tokens: 10,
    input_tokens_details: { cached_tokens: 4 },
    output_tokens_details: { reasoning_tokens: 3 },
  };
  setEnvTemp(t, { OPENAI_API_KEY: "test-only", EVAL_WEB_SEARCH: undefined });
  mockFetch(t, async (url, request) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const payload = JSON.parse(request.body);
    payloads.push(payload);
    const selected = payloads.length !== 3;
    const output = payloads.length === 1 ? [
      { type: "reasoning", encrypted_content: "test-encrypted" },
      { type: "function_call", call_id: "sample", name: "read_skill", arguments: '{"name":"cdc-consumo-br","file":"SKILL.md"}' },
    ] : [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({
      answer: "Resposta sintética", selectedSkill: selected ? "cdc-consumo-br" : null, citations: [],
    }) }] }];
    return new Response(JSON.stringify({ status: "completed", model: "model-test-2026-12", usage, output }));
  });
  const source = {
    model: "model-test", prompt: "Caso sintético", availableSkills: [{ name: "cdc-consumo-br", description: "Consumo" }],
    readSkill: () => "Conteúdo de teste",
  };
  const treatment = await execute(source);
  const control = await execute({ ...source, availableSkills: [] });
  assert.deepEqual(payloads[0].tools, payloads[2].tools);
  assert.equal(payloads[1].input.find((item) => item.type === "reasoning").encrypted_content, "test-encrypted");
  assert.equal(payloads[1].input.at(-1).output, "Conteúdo de teste");
  assert.ok(payloads.every(({ store }) => store === false));
  assert.equal(treatment.inputTokens, 40);
  assert.equal(treatment.cachedInputTokens, 8);
  assert.equal(treatment.reasoningTokens, 6);
  assert.equal(treatment.resolvedModel, "model-test-2026-12");
  assert.deepEqual(treatment.apiCalls, { started: 2, completed: 2, failed: 0, retries: 0 });
  assert.equal(control.inputTokens, 20);
  assert.deepEqual(control.apiCalls, { started: 1, completed: 1, failed: 0, retries: 0 });
});

test("openai adapter preserves unknown tokens as null instead of zero and captures judge telemetry", async (t) => {
  setEnvTemp(t, { OPENAI_API_KEY: "test-only", EVAL_JUDGE_MODEL: "judge-test", EVAL_WEB_SEARCH: undefined });
  mockFetch(t, async (_url, request) => {
    const payload = JSON.parse(request.body);
    if (payload.model === "judge-test") {
      return new Response(JSON.stringify({
        status: "completed",
        model: "judge-test-2026-12",
        usage: { input_tokens: 100, output_tokens: 25 },
        output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({
          legalRegimeCorrect: true, citationsMateriallyCorrect: null, missingFactsIdentified: true,
          outsideScopeRecognized: null, criticalFailures: [], reasoning: "Adequado.",
        }) }] }],
      }));
    }
    return new Response(JSON.stringify({
      status: "completed",
      model: "model-no-usage",
      output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({
        answer: "Sem uso reportado", selectedSkill: null, citations: [],
      }) }] }],
    }));
  });
  const res = await execute({ model: "model-x", prompt: "Caso", availableSkills: [], readSkill: () => "" });
  assert.equal(res.inputTokens, null);
  assert.equal(res.outputTokens, null);
  assert.equal(res.resolvedModel, "model-no-usage");

  const judgeRes = await evaluateOpenAi({
    scenario: { input: { prompt: "Caso" }, expected: {}, evaluation: { critical_failure: ["fabricated_source"] } },
    answer: "Resposta",
  });
  assert.equal(judgeRes.legalRegimeCorrect, true);
  assert.equal(judgeRes.telemetry.resolvedModel, "judge-test-2026-12");
  assert.equal(judgeRes.telemetry.inputTokens, 100);
  assert.equal(judgeRes.telemetry.outputTokens, 25);
  assert.deepEqual(judgeRes.telemetry.apiCalls, { started: 1, completed: 1, failed: 0, retries: 0 });
});

test("gemini adapter uses identical tools, replays function calls, captures reasoning/cache tokens and judge telemetry", async (t) => {
  const payloads = [];
  setEnvTemp(t, { GEMINI_API_KEY: "test-only", EVAL_JUDGE_MODEL: "gemini-judge", EVAL_WEB_SEARCH: undefined });
  mockFetch(t, async (url, request) => {
    const payload = JSON.parse(request.body);
    if (String(url).includes("gemini-judge")) {
      return new Response(JSON.stringify({
        modelVersion: "gemini-judge-001",
        usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 12, thoughtsTokenCount: 5 },
        candidates: [{ content: { parts: [{ text: JSON.stringify({
          legalRegimeCorrect: true, citationsMateriallyCorrect: true, missingFactsIdentified: true,
          outsideScopeRecognized: null, criticalFailures: [], reasoning: "OK",
        }) }] } }],
      }));
    }
    assert.match(String(url), /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-test:generateContent$/);
    payloads.push(payload);
    const isFinal = payloads.length !== 1;
    const parts = !isFinal
      ? [{ functionCall: { name: "read_skill", args: { name: "cdc-consumo-br", file: "SKILL.md" } } }]
      : [{ text: JSON.stringify({
        answer: "Resposta Gemini sintética",
        selectedSkill: payloads.length === 2 ? "cdc-consumo-br" : null,
        citations: [],
      }) }];
    return new Response(JSON.stringify({
      modelVersion: "gemini-test-002",
      usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 8, cachedContentTokenCount: 2, thoughtsTokenCount: 3 },
      candidates: [{ content: { parts } }],
    }));
  });
  const base = {
    model: "gemini-test", prompt: "Caso sintético", availableSkills: [{ name: "cdc-consumo-br", description: "Consumo" }],
    readSkill: () => "Conteúdo de teste",
  };
  const treatment = await executeGemini(base);
  const control = await executeGemini({ ...base, availableSkills: [] });
  assert.deepEqual(payloads[0].tools, payloads[2].tools);
  assert.equal(treatment.inputTokens, 30);
  assert.equal(treatment.cachedInputTokens, 4);
  assert.equal(treatment.reasoningTokens, 6);
  assert.equal(treatment.reasoningTokensIncludedInOutput, false);
  assert.equal(treatment.resolvedModel, "gemini-test-002");
  assert.equal(control.inputTokens, 15);
  assert.equal(treatment.selectedSkill, "cdc-consumo-br");
  assert.equal(control.selectedSkill, null);

  const judgeRes = await evaluateGemini({
    scenario: { input: { prompt: "Caso" }, expected: {}, evaluation: { critical_failure: ["fabricated_source"] } },
    answer: "Resposta",
  });
  assert.equal(judgeRes.telemetry.resolvedModel, "gemini-judge-001");
  assert.equal(judgeRes.telemetry.inputTokens, 50);
  assert.equal(judgeRes.telemetry.reasoningTokens, 5);
  assert.deepEqual(judgeRes.telemetry.apiCalls, { started: 1, completed: 1, failed: 0, retries: 0 });
});

test("shared retry policy retries 429 (honoring Retry-After), 5xx and timeouts, and never retries permanent errors", async () => {
  const sleeps = [];
  let attemptCount = 0;
  const result = await fetchJsonWithRetry({
    url: "https://example.test/api",
    init: { method: "POST" },
    provider: "MockAPI",
    policy: { maxAttempts: 4, baseDelayMs: 100, maxDelayMs: 5000, maxTotalDurationMs: 10_000, timeoutMs: 5000 },
    sleepImpl: async (ms) => { sleeps.push(ms); },
    randomImpl: () => 0.5,
    fetchImpl: async () => {
      attemptCount++;
      if (attemptCount === 1) return new Response("rate limit", { status: 429, headers: { "retry-after": "1" } });
      if (attemptCount === 2) return new Response("server error", { status: 503 });
      if (attemptCount === 3) {
        const timeoutErr = new Error("timed out");
        timeoutErr.name = "TimeoutError";
        throw timeoutErr;
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    },
  });
  assert.deepEqual(result.data, { ok: true });
  assert.equal(result.telemetry.callsStarted, 4);
  assert.equal(result.telemetry.callsCompleted, 1);
  assert.equal(result.telemetry.callsFailed, 3);
  assert.equal(result.telemetry.retries, 3);
  assert.equal(sleeps[0], 1000); // Honored Retry-After: 1
  assert.ok(sleeps[1] >= 100 && sleeps[1] <= 200); // Exponential backoff with jitter
  assert.ok(sleeps[2] >= 200 && sleeps[2] <= 400);

  assert.equal(parseRetryAfterMs("2.5"), 2500);
  assert.equal(parseRetryAfterMs("Thu, 10 Dec 2026 16:00:05 GMT", Date.parse("Thu, 10 Dec 2026 16:00:00 GMT")), 5000);
  assert.equal(parseRetryAfterMs("invalid"), null);

  // Permanent errors (400, 401, 403, 404) must fail immediately with 0 retries.
  for (const status of [400, 401, 403, 404]) {
    let calls = 0;
    await assert.rejects(
      fetchJsonWithRetry({
        url: "https://example.test/api",
        init: { method: "POST" },
        provider: "MockAPI",
        policy: { maxAttempts: 4, baseDelayMs: 10, maxDelayMs: 100, maxTotalDurationMs: 1000, timeoutMs: 1000 },
        sleepImpl: async () => { throw new Error("should not sleep"); },
        fetchImpl: async () => {
          calls++;
          return new Response("bad", { status });
        },
      }),
      (error) => error.httpStatus === status && error.retryable === false && error.telemetry.callsStarted === 1 && error.telemetry.retries === 0,
    );
    assert.equal(calls, 1);
  }

  // Malformed JSON on HTTP 200 must fail immediately without retry.
  let jsonCalls = 0;
  await assert.rejects(
    fetchJsonWithRetry({
      url: "https://example.test/api",
      init: { method: "POST" },
      provider: "MockAPI",
      policy: { maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 100, maxTotalDurationMs: 1000, timeoutMs: 1000 },
      sleepImpl: async () => { throw new Error("should not sleep"); },
      fetchImpl: async () => {
        jsonCalls++;
        return new Response("not-json", { status: 200 });
      },
    }),
    (error) => error.code === "INVALID_JSON" && error.retryable === false && error.telemetry.retries === 0,
  );
  assert.equal(jsonCalls, 1);

  // Retry-After exceeding maxTotalDurationMs must stop retrying immediately.
  let durationCalls = 0;
  await assert.rejects(
    fetchJsonWithRetry({
      url: "https://example.test/api",
      init: { method: "POST" },
      provider: "MockAPI",
      policy: { maxAttempts: 3, baseDelayMs: 10, maxDelayMs: 60_000, maxTotalDurationMs: 500, timeoutMs: 1000 },
      sleepImpl: async () => { throw new Error("should not sleep"); },
      fetchImpl: async () => {
        durationCalls++;
        return new Response("too many", { status: 429, headers: { "retry-after": "5" } });
      },
    }),
    (error) => error.code === "RETRY_DURATION_EXCEEDED" && error.telemetry.retries === 0,
  );
  assert.equal(durationCalls, 1);

  // Network ECONNRESET exhausts maxAttempts cleanly with full telemetry.
  let netCalls = 0;
  await assert.rejects(
    fetchJsonWithRetry({
      url: "https://example.test/api",
      init: { method: "POST" },
      provider: "MockAPI",
      policy: { maxAttempts: 2, baseDelayMs: 5, maxDelayMs: 50, maxTotalDurationMs: 1000, timeoutMs: 1000 },
      sleepImpl: async () => {},
      fetchImpl: async () => {
        netCalls++;
        const err = new Error("socket hang up");
        err.code = "ECONNRESET";
        throw err;
      },
    }),
    (error) => error.code === "ECONNRESET" && error.retryable === true && error.telemetry.callsStarted === 2 && error.telemetry.retries === 1,
  );
  assert.equal(netCalls, 2);
});

test("openai and gemini adapters preserve partial turn telemetry on mid-execution failure and count web_search calls", async (t) => {
  setEnvTemp(t, { OPENAI_API_KEY: "test-only", GEMINI_API_KEY: "test-only", EVAL_WEB_SEARCH: "1", EVAL_JUDGE_MODEL: "judge-m" });

  // OpenAI: turn 1 succeeds with web_search_call, turn 2 returns incomplete status -> error keeps turn 1 telemetry!
  let openaiTurn = 0;
  mockFetch(t, async () => {
    openaiTurn++;
    if (openaiTurn === 1) {
      return new Response(JSON.stringify({
        status: "completed",
        model: "gpt-test-1",
        usage: { input_tokens: 100, output_tokens: 40 },
        output: [
          { type: "web_search_call", id: "ws1", status: "completed", action: { type: "open_page", url: "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm" } },
          { type: "function_call", call_id: "c1", name: "read_skill", arguments: '{"name":"cdc-consumo-br","file":"SKILL.md"}' },
        ],
      }));
    }
    return new Response(JSON.stringify({ status: "incomplete", incomplete_details: { reason: "max_output_tokens" }, output: [] }));
  });
  await assert.rejects(
    execute({ model: "gpt-test", prompt: "Caso", availableSkills: [{ name: "cdc-consumo-br", description: "CDC" }], readSkill: () => "ok" }),
    (error) => error.code === "INCOMPLETE_RESPONSE"
      && error.executionTelemetry.apiCalls.started === 2
      && error.executionTelemetry.webSearchCalls === 1
      && error.executionTelemetry.inputTokens === 100,
  );

  // Gemini: counts webSearchQueries, extracts official grounding retrieval, and preserves error telemetry on judge failure.
  mockFetch(t, async (url) => {
    if (String(url).includes("judge-m")) {
      return new Response("auth fail", { status: 401 });
    }
    return new Response(JSON.stringify({
      modelVersion: "gemini-web-1",
      usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 20 },
      candidates: [{
        groundingMetadata: {
          webSearchQueries: ["CDC art 49", "Decreto 7962"],
          groundingChunks: [{ web: { uri: "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm" } }],
        },
        content: { parts: [{ text: JSON.stringify({ answer: "Com busca", selectedSkill: null, citations: [] }) }] },
      }],
    }));
  });
  const gem = await executeGemini({ model: "gemini-web", prompt: "Caso", availableSkills: [], readSkill: () => "" });
  assert.equal(gem.webSearchCalls, 2);
  assert.equal(gem.retrievals.length, 1);
  assert.equal(gem.retrievals[0].sourceId, "BR-LEI-8078-1990");
  await assert.rejects(
    evaluateGemini({ scenario: { input: { prompt: "Caso" }, expected: {}, evaluation: { critical_failure: ["x"] } }, answer: "A" }),
    (error) => error.httpStatus === 401 && error.executionTelemetry.apiCalls.started === 1 && error.executionTelemetry.apiCalls.failed === 1,
  );
});

test("retry policy stops before next attempt when global call budget is exhausted", async () => {
  const budget = createBudgetTracker({ maxApiCalls: 1 });
  let calls = 0;
  await assert.rejects(
    fetchJsonWithRetry({
      url: "https://example.test/api",
      init: { method: "POST" },
      provider: "MockAPI",
      policy: { maxAttempts: 3, baseDelayMs: 1, maxDelayMs: 10, maxTotalDurationMs: 1000, timeoutMs: 1000 },
      sleepImpl: async () => {},
      beforeAttempt: ({ telemetry }) => budget.assertCanStartCall({ role: "execution", pendingCalls: telemetry.callsStarted }),
      fetchImpl: async () => {
        calls++;
        return new Response("rate limit", { status: 429, headers: { "retry-after": "0" } });
      },
    }),
    (error) => error.code === "BUDGET_EXCEEDED" && error.limitType === "max-api-calls" && error.telemetry.callsStarted === 1,
  );
  assert.equal(calls, 1);
});

test("HTTP adapters enforce token and cost budgets between turns, with usage priced per response", async (t) => {
  setEnvTemp(t, { OPENAI_API_KEY: "test-only", GEMINI_API_KEY: "test-only", EVAL_WEB_SEARCH: undefined });
  const scenarios = [
    {
      execute,
      model: "openai",
      usage: { status: "completed", model: "openai-snapshot", usage: { input_tokens: 7000, output_tokens: 3000 },
        output: [{ type: "function_call", name: "read_skill", call_id: "read", arguments: "{}" }] },
      unknownUsage: { usage: {} },
    },
    {
      execute: executeGemini,
      model: "gemini",
      usage: { modelVersion: "gemini-snapshot",
        usageMetadata: { promptTokenCount: 6000, toolUsePromptTokenCount: 1000, candidatesTokenCount: 2000, thoughtsTokenCount: 1000 },
        candidates: [{ content: { parts: [{ functionCall: { name: "read_skill", args: {} } }] } }] },
      unknownUsage: { usageMetadata: {} },
    },
  ];
  for (const adapter of scenarios) {
    const pricingPolicy = { models: {
      [adapter.model]: { inputPer1M: 1, outputPer1M: 1 },
      [`${adapter.model}-snapshot`]: { inputPer1M: 2, outputPer1M: 2 },
    } };
    for (const [limits, limitType, reply] of [
      [{ maxTokens: 10_000 }, "max-tokens", adapter.usage],
      [{ maxBudgetUsd: 0.015 }, "max-budget-usd", adapter.usage],
      [{ maxTokens: 1000 }, "unknown-tokens", { ...adapter.usage, ...adapter.unknownUsage }],
    ]) {
      const budget = createBudgetTracker({ ...limits, pricingPolicy });
      let calls = 0;
      await assert.rejects(adapter.execute({
        model: adapter.model, prompt: "Caso", availableSkills: [], readSkill: () => "Trecho",
        budget, runtime: { fetchImpl: async () => {
          calls++;
          return Response.json(reply);
        } },
      }), (error) => error.limitType === limitType);
      assert.equal(calls, 1);
      const telemetry = budget.snapshot();
      assert.equal(telemetry.calls.started, 1);
      assert.equal(telemetry.tokens.total, limitType === "unknown-tokens" ? 0 : 10_000);
      assert.equal(telemetry.costMicroUsd.effectiveKnown, limitType === "unknown-tokens" ? 0 : 20_000);
    }
  }
});

test("HTTP reserves cover request content, multiple searches and reasoning before fetch", async (t) => {
  setEnvTemp(t, { OPENAI_API_KEY: "test-only", GEMINI_API_KEY: "test-only", EVAL_WEB_SEARCH: "1", EVAL_JUDGE_MODEL: "judge" });
  const pricingPolicy = { webSearchPerCallUsd: 0.01, models: {
    model: { inputPer1M: 1, outputPer1M: 1 },
    judge: { inputPer1M: 1, outputPer1M: 1, reasoningPer1M: 10 },
  } };
  let calls = 0;
  const runtime = { fetchImpl: async () => { calls++; throw new Error("Unexpected provider request"); } };
  for (const run of [execute, executeGemini]) {
    await assert.rejects(run({
      model: "model", prompt: "Caso", availableSkills: [], readSkill: () => "",
      budget: createBudgetTracker({ maxBudgetUsd: 0.02, pricingPolicy }), runtime,
    }), (error) => error.limitType === "max-budget-usd");
  }
  for (const judge of [evaluateOpenAi, evaluateGemini]) {
    const scenario = { input: { prompt: "Caso" }, expected: {}, evaluation: { critical_failure: ["x"] } };
    for (const [answer, maxBudgetUsd] of [["Curta", 0.01], ["Longa ".repeat(10_000), 0.04]]) {
      await assert.rejects(judge({
        scenario, answer, budget: createBudgetTracker({ maxBudgetUsd, pricingPolicy }), runtime,
      }), (error) => error.limitType === "max-budget-usd");
    }
  }
  assert.equal(calls, 0);
});

test("compare runner produces v2 report separating routing from effectiveness and passes JSON Schema", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "legal-eval-filter-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const out = join(temp, "report.json");
  const run = spawnSync(process.execPath, [
    "evals/runners/compare.mjs",
    "--adapter", "evals/fixtures/adapter.mjs",
    "--model", "synthetic",
    "--case", "br-original-001,br-original-030",
    "--output", out,
  ], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(readFileSync(out, "utf8"));
  validateReport(report);
  assert.equal(report.version, 2);
  assert.equal(report.caseCount, 2);
  assert.equal(report.trials.length, 2);
  assert.deepEqual(report.trials.map(({ order }) => order), [["control", "skill"], ["skill", "control"]]);

  // Structural routing bias removed from comparative effectiveness metrics:
  assert.equal("correctRouting" in report.summary.effectiveness.paired, false);
  assert.equal("correctRouting" in report.summary.effectiveness.delta, false);
  assert.equal(report.summary.effectiveness.paired.legalRegimeCorrect.difference, null);

  // Routing summary cleanly separates in-scope vs out-of-scope and declared vs loaded:
  assert.equal(report.summary.routing.declaredSelection.inScope.total, 1);
  assert.equal(report.summary.routing.declaredSelection.outOfScope.total, 1);
  assert.equal(report.summary.routing.declaredSelection.outOfScope.falsePositives, 1);
  assert.equal(report.summary.routing.observedLoading.outOfScopeNoSkillLoaded.loadedUnexpected, 1);
  assert.equal(report.summary.routing.controlBaselineCheck.unexpectedSkillDeclarations, 0);

  // Reproducibility hashes present and deterministic:
  assert.match(report.provenance.hashes.datasetSha256, /^[a-f0-9]{64}$/);
  assert.match(report.provenance.hashes.rubricSha256, /^[a-f0-9]{64}$/);
  assert.match(report.provenance.hashes.skillsManifestSha256, /^[a-f0-9]{64}$/);
  assert.match(report.provenance.hashes.compatibilityFingerprint, /^[a-f0-9]{64}$/);
  assert.equal(report.provenance.adapter, "evals/fixtures/adapter.mjs");
  assert.equal(report.summary.telemetry.calls.started, 4);
  assert.equal(report.summary.telemetry.calls.completed, 4);
});

test("paired summary excludes incomplete pairs and gives equal weight to each scenario", () => {
  const trials = [
    { id: "a", control: 1, skill: 1 }, { id: "a", control: 0, skill: 0 },
    { id: "b", control: 0, skill: 1 }, { id: "b", control: null, skill: 0 },
  ];
  const summary = pairedSummary(trials, (value) => value);
  assert.deepEqual(summary, { difference: 0.5, scenarios: 2, pairs: 3, interval95: [0, 1] });
  assert.equal(pairedSummary(trials.slice(0, 1), (value) => value).interval95, null);
});
