import assert from "node:assert/strict";
import { test } from "node:test";
import { researchSession } from "../integrations/tool-contracts/research-session.mjs";
import { SensitiveDataError, scanSensitiveData } from "../scripts/lib/sensitive-data.mjs";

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
  const receipt = {
    id: "read-1", sourceId: cdc, url: `${cdcUrl}#art49`, status: "ok", accessedAt: "2026-12-10",
    text: "Trecho sintético íntegro.", documentHash: "sha256:abc123",
  };
  const review = {
    ...citation, sourceId: cdc, retrievalId: receipt.id, reviewer: "review-test",
    reviewedAt: "2026-12-10", reviewVersion: "1.0", supportsClaim: true, applicableOnFactDate: true,
  };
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
  assert.equal(report.observations[0].evidenceProvenance.documentHash, "sha256:abc123");
  assert.equal(report.observations[0].evidenceProvenance.reviewerId, "review-test");
  assert.ok(report.trustBoundary.verifiedLocally.length > 0);
  assert.ok(report.trustBoundary.requiresTrustedExternalComponents.length > 0);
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

test("blocks PII and secrets before external transmission without mutating text or leaking raw values", async () => {
  let providerCalled = 0;
  const session = researchSession({ maxCalls: 5, maxMicroUsd: 500, providers: [
    { id: "external", tools: [{ id: "verify", capability: "verifyCitation", maxMicroUsd: 50,
      async run() {
        providerCalled++;
        return { status: "ok", urls: [cdcUrl] };
      } }] },
  ] });

  const sensitiveCases = [
    { label: "CPF formatado", field: "claim", value: "Consumidor CPF 123.456.789-00 pediu estorno.", secret: "123.456.789-00", category: "cpf" },
    { label: "CPF sem pontuacao valido", field: "claim", value: "Cadastro 52998224725 vinculado ao pedido.", secret: "52998224725", category: "cpf" },
    { label: "CNPJ formatado", field: "claim", value: "Fornecedor 12.345.678/0001-90 recusou garantia.", secret: "12.345.678/0001-90", category: "cnpj" },
    { label: "E-mail", field: "claim", value: "Contato maria.silva@exemplo.com.br no SAC.", secret: "maria.silva@exemplo.com.br", category: "email" },
    { label: "Telefone BR", field: "supportingExcerpt", value: "Ligue para (11) 98765-4321 para cancelar.", secret: "98765-4321", category: "phone" },
    { label: "Chave OpenAI", field: "supportingExcerpt", value: "Erro com chave sk-TestSecretValue1234567890", secret: "sk-TestSecretValue1234567890", category: "secret_or_credential" },
    { label: "Token JWT", field: "claim", value: "Sessao eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.abc123def456", secret: "eyJhbGciOiJIUzI1NiJ9", category: "secret_or_credential" },
    { label: "RG rotulado", field: "claim", value: "Documento RG 12.345.678-9 anexado ao pedido.", secret: "12.345.678-9", category: "rg" },
    { label: "Cartão Luhn", field: "supportingExcerpt", value: "Cobrança no cartão 4532-0151-1283-0366 contestada.", secret: "4532-0151-1283-0366", category: "payment_card" },
    { label: "Credencial em URL", field: "supportingExcerpt", value: "Webhook https://usuario:segredo123@api.exemplo.test/hook falhou.", secret: "segredo123", category: "secret_or_credential" },
    { label: "Identificador nominal", field: "supportingExcerpt", value: "Titular: Joao Carlos Pereira solicitou acesso.", secret: "Joao Carlos Pereira", category: "personal_identifier" },
  ];

  for (const item of sensitiveCases) {
    const payload = {
      provision: "Art. 49",
      claim: item.field === "claim" ? item.value : "Direito de arrependimento em 7 dias corridos.",
      applicableOn: "2026-12-08",
      ...(item.field === "supportingExcerpt" ? { supportingExcerpt: item.value } : {}),
    };
    await assert.rejects(
      session.run("verifyCitation", cdc, payload),
      (error) => {
        assert.ok(error instanceof SensitiveDataError, item.label);
        assert.equal(error.field, item.field);
        assert.ok(error.categories.includes(item.category), `${item.label}: ${error.categories}`);
        assert.equal(error.message.includes(item.secret), false, `Vazamento na mensagem de erro em ${item.label}`);
        return true;
      },
    );
  }

  assert.equal(providerCalled, 0);
  const report = session.report();
  assert.equal(report.calls, 0);
  assert.equal(report.reservedMicroUsd, 0);
  assert.equal(report.blockedPrechecks.length, sensitiveCases.length);
  const serializedReport = JSON.stringify(report);
  for (const item of sensitiveCases) {
    assert.equal(serializedReport.includes(item.secret), false, `Vazamento no relatório em ${item.label}`);
  }
});

test("minimization detector avoids false positives on generic Brazilian legal citations and excerpts", () => {
  const safeTexts = [
    "O art. 49 do CDC (Lei 8.078/1990) assegura arrependimento em 7 dias corridos nas compras fora do estabelecimento.",
    "Conforme a Resolução CD/ANPD nº 15/2024, art. 6º, o prazo geral é de 3 dias úteis e 6 dias úteis para agente de pequeno porte (Res. CD/ANPD nº 2/2022).",
    "O Tema 929 do STJ (REsp 1.823.284/SP) e as Súmulas 297, 385, 479 e 548 do STJ tratam de responsabilidade bancária e repetição de indébito.",
    "O Marco Civil da Internet (Lei 12.965/2014, art. 15) e o Decreto 8.771/2016 (art. 15-A) regulam registros de acesso, IP e porta lógica por 6 meses.",
    "O ECA Digital (Lei 15.211/2025, art. 29) e o Decreto 12.880/2026 (art. 47) vedam perfilamento comercial de menores.",
    "A Portaria MGI nº 11.460/2025 lista feriados de 2026-04-03 e 01/01/2026; Decreto 13.135/2026 vigente desde 02/11/2026.",
    "O consumidor pode reclamar vício em 30 ou 90 dias (art. 26 do CDC) e contestar cobrança de R$ 1.250,00.",
  ];
  for (const text of safeTexts) {
    const scan = scanSensitiveData(text);
    assert.deepEqual(scan, { hasSensitiveData: false, categories: [] }, `Falso positivo em: ${text}`);
  }
});
