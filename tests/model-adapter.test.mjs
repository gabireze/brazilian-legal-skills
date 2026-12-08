import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { execute } from "../evals/runners/openai.mjs";
import { execute as executeGemini } from "../evals/runners/gemini.mjs";

test("uses identical model tools and replays stateless function calls", async (t) => {
  const payloads = [];
  const usage = { input_tokens: 20, output_tokens: 10 };
  const key = process.env.OPENAI_API_KEY;
  const web = process.env.EVAL_WEB_SEARCH;
  process.env.OPENAI_API_KEY = "test-only";
  delete process.env.EVAL_WEB_SEARCH;
  t.after(() => {
    if (key === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = key;
    if (web === undefined) delete process.env.EVAL_WEB_SEARCH;
    else process.env.EVAL_WEB_SEARCH = web;
  });
  t.mock.method(globalThis, "fetch", async (url, request) => {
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
    return new Response(JSON.stringify({ status: "completed", usage, output }));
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
  assert.equal(control.inputTokens, 20);
});

test("gemini adapter uses identical tools, replays function calls and records token usage", async (t) => {
  const payloads = [];
  const key = process.env.GEMINI_API_KEY;
  const web = process.env.EVAL_WEB_SEARCH;
  process.env.GEMINI_API_KEY = "test-only";
  delete process.env.EVAL_WEB_SEARCH;
  t.after(() => {
    if (key === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = key;
    if (web === undefined) delete process.env.EVAL_WEB_SEARCH;
    else process.env.EVAL_WEB_SEARCH = web;
  });
  t.mock.method(globalThis, "fetch", async (url, request) => {
    assert.match(String(url), /^https:\/\/generativelanguage\.googleapis\.com\/v1beta\/models\/gemini-test:generateContent$/);
    const payload = JSON.parse(request.body);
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
      usageMetadata: { promptTokenCount: 15, candidatesTokenCount: 8 },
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
  assert.equal(control.inputTokens, 15);
  assert.equal(treatment.selectedSkill, "cdc-consumo-br");
  assert.equal(control.selectedSkill, null);
});

test("compare runner supports --skill, --difficulty, --limit filters and computes summary deltas", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "legal-eval-filter-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const out = join(temp, "report.json");
  const run = spawnSync(process.execPath, [
    "evals/runners/compare.mjs",
    "--adapter", "evals/fixtures/adapter.mjs",
    "--model", "synthetic",
    "--difficulty", "adversarial",
    "--limit", "2",
    "--output", out,
  ], { encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const report = JSON.parse(readFileSync(out, "utf8"));
  assert.equal(report.caseCount, 2);
  assert.equal(report.trials.length, 2);
  assert.equal(typeof report.summary.delta.correctRouting, "number");
});
