import assert from "node:assert/strict";
import { test } from "node:test";
import { execute } from "../evals/runners/openai.mjs";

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
