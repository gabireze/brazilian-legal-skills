import assert from "node:assert/strict";
import { test } from "node:test";
import { researchSession } from "../integrations/tool-contracts/research-session.mjs";

const cdc = "BR-LEI-8078-1990";
const cdcUrl = "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm";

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
      async run() { return { status: "ok", urls: ["https://www.planalto.gov.br/ccivil_03/leis/l9093.htm"] }; } }] },
  ] });
  assert.equal((await session.run("fetchDocument", "BR-LEI-8078-1990")).status, "unavailable");
});

test("verifies the provision and claim only with a matching receipt and dated independent review", async () => {
  const citation = { provision: "Art. 49", claim: "Alegação sintética", applicableOn: "2026-12-08", claimsPrivateNote: "fora do contrato" };
  const receipt = { id: "read-1", sourceId: cdc, url: `${cdcUrl}#art49`, status: "ok", accessedAt: "2026-12-10", text: "Trecho sintético íntegro." };
  const review = { ...citation, sourceId: cdc, retrievalId: receipt.id, reviewer: "review-test", supportsClaim: true, applicableOnFactDate: true };
  const evidence = { source_id: cdc, source_url: receipt.url, provision: citation.provision, claim: citation.claim,
    accessed_at: receipt.accessedAt, verification_status: "verified", applicable_on_fact_date: true,
    supporting_excerpt: "Trecho sintético", limitations: [], retrieval_id: receipt.id, reviewed_by: review.reviewer };
  const requests = [];
  const session = researchSession({ maxCalls: 3, maxMicroUsd: 90, reviews: [review], providers: [
    { id: "test", tools: [{ id: "verify", capability: "verifyCitation", maxMicroUsd: 30, estimatedMicroUsd: 12,
      async run(input) {
        requests.push(input);
        const response = { status: "ok", urls: [receipt.url], receipt, evidence };
        if (requests.length === 2) return { ...response, actualMicroUsd: 0, receipt: { ...receipt, text: "outro trecho" } };
        return requests.length === 1 ? { ...response, actualMicroUsd: 10 } : response;
      } }] },
  ] });
  await assert.rejects(session.run("verifyCitation", cdc, { ...citation, applicableOn: "2026-02-29" }), /data dos fatos/);
  await assert.rejects(session.run("verifyCitation", cdc), /dispositivo/);
  assert.deepEqual(await session.run("verifyCitation", cdc, citation), { status: "ok", urls: [receipt.url], evidenceId: receipt.id });
  assert.equal((await session.run("verifyCitation", cdc, citation)).status, "partially_verified");
  assert.equal((await session.run("verifyCitation", cdc, { ...citation, applicableOn: "2026-12-09" })).status, "partially_verified");
  assert.deepEqual(Object.keys(requests[0]).sort(), ["applicableOn", "claim", "provision", "sourceId", "url"]);
  const report = session.report();
  assert.equal(report.reservedMicroUsd, 90);
  assert.equal(report.estimatedMicroUsd, 36);
  assert.equal(report.actualMicroUsd, 10);
  assert.equal(report.callsWithActual, 2);
  assert.doesNotMatch(JSON.stringify(report), /Alegação sintética|Trecho sintético|fora do contrato/);
});

test("records provider charges on rejected responses and blocks further calls after an overrun", async () => {
  const session = researchSession({ maxCalls: 2, maxMicroUsd: 100, providers: [
    { id: "test", tools: [{ id: "fetch", capability: "fetchDocument", maxMicroUsd: 30,
      async run() { return { status: "ok", urls: ["https://www.planalto.gov.br/ccivil_03/leis/l9093.htm"], actualMicroUsd: 31 }; } }] },
  ] });
  assert.equal((await session.run("fetchDocument", cdc)).status, "unavailable");
  assert.equal((await session.run("fetchDocument", cdc)).status, "unavailable");
  const report = session.report();
  assert.equal(report.calls, 1);
  assert.equal(report.overBudget, true);
  assert.equal(report.actualMicroUsd, 31);
});
