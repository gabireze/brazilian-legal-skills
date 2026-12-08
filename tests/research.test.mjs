import assert from "node:assert/strict";
import { test } from "node:test";
import { researchSession } from "../integrations/tool-contracts/research-session.mjs";

test("selects only approved capabilities and falls back within the budget", async () => {
  const sourceId = "BR-LEI-8078-1990";
  const requests = [];
  const id = "brazil-legal";
  const session = researchSession({ maxCalls: 2, maxMicroUsd: 100, providers: [
    { id: "native", tools: [{ id, capability: "search", maxMicroUsd: 60, async run(input) {
      requests.push(input);
      return { status: "unavailable" };
    } }] },
    { id: "managed", tools: [{ id, capability: "search", maxMicroUsd: 40, async run(input) {
      requests.push(input);
      return { status: "ok", urls: ["https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm"] };
    } }] },
  ] });
  assert.equal((await session.run("search", sourceId)).status, "ok");
  assert.equal((await session.run("search", sourceId)).status, "unavailable");
  assert.deepEqual(requests.map((request) => request.jurisdiction), ["BR", "BR"]);
  assert.equal(session.report().reservedMicroUsd, 100);
  assert.equal(session.report().observations.length, 2);
  await assert.rejects(session.run("send", sourceId), /capacidade prevista/);
});

test("does not return a different document as evidence of the requested source", async () => {
  const session = researchSession({ maxCalls: 1, maxMicroUsd: 0, providers: [
    { id: "native", tools: [{ id: "fetch", capability: "fetchDocument", maxMicroUsd: 0,
      async run() { return { status: "ok", urls: ["https://www.bcb.gov.br/estabilidadefinanceira/pix"] }; } }] },
  ] });
  assert.equal((await session.run("fetchDocument", "BR-LEI-8078-1990")).status, "unavailable");
});
