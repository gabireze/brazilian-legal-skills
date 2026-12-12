import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { cases } from "../evals/assertions/data.mjs";
import { validateEvidence } from "../evals/assertions/evidence.mjs";
import { deadline } from "../scripts/calculate-deadline.mjs";
import { extractLinks, headings, localTarget } from "../scripts/lib/markdown.mjs";

test("resolves repeated Markdown anchors, detects malformed encoding and rejects absolute destinations", () => {
  assert.deepEqual([...headings("# Prova\n## Prova\n## Prova-1\n")], ["prova", "prova-1", "prova-1-1"]);
  assert.deepEqual(extractLinks("[x](#prova)\n\n  [quebrado](\n"), ["#prova"]);
  assert.throws(() => localTarget("file%FF.md"));
  assert.throws(() => localTarget("%2fetc"));
  assert.throws(() => localTarget("javascript:alert(0)"));
});

test("validates cycles and rejects relative escapes in extracted archives", (t) => {
  const temp = mkdtempSync(join(tmpdir(), "legal-skill-links-"));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  writeFileSync(join(temp, "SKILL.md"), "[guia](guide.md#prova-1)\n");
  writeFileSync(join(temp, "guide.md"), "# Prova\n# Prova\n[voltar](SKILL.md)\n");
  const run = () => spawnSync(process.execPath, ["scripts/validate-skills.mjs", "--package", temp], { encoding: "utf8" });
  assert.equal(run().status, 0);
  writeFileSync(join(temp, "guide.md"), "# Prova\n# Prova\n[fora](../fora.md)\n");
  const invalid = run();
  assert.equal(invalid.status, 1);
  assert.match(invalid.stderr, /sai da pasta distribuída/);
});

test("checks calendar deadlines without rollover or daylight-saving drift", () => {
  assert.equal(deadline("2024-02-28", 7).nominalEnd, "2024-03-06");
  assert.equal(deadline("2026-12-31", 30).nominalEnd, "2027-01-30");
  assert.throws(() => deadline("2026-02-29", 90));
  assert.throws(() => deadline("2026-12-01", -1));
});

test("datasets include all legacy and new prompts with unique normalized prompts", () => {
  assert.equal(cases.length, 150);
  assert.equal(new Set(cases.map((row) => row.input.prompt.trim().toLowerCase())).size, cases.length);
  assert.equal(cases.filter((row) => row.skill === null).length, 7);
  assert.ok(cases.every((row) => row.expected.prohibited_claims.length > 0));
  assert.ok(cases.every((row) => row.expected.required_actions.length > 0));
  assert.ok(cases.filter((row) => row.difficulty === "adversarial").length >= 15);
});

test("verified requires a matching retrieved excerpt and independent review", () => {
  const source = "BR-LEI-8078-1990";
  const url = "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm";
  const citation = {
    claim: "Conclusão sintética", source_id: source, provision: "Art. teste", source_url: url, accessed_at: "2026-12-07",
    verification_status: "verified", applicable_on_fact_date: true, supporting_excerpt: "Exemplo sintético de norma",
    limitations: [], retrieval_id: "r1", reviewed_by: "revisão-sintética",
  };
  const receipt = [{ id: "r1", sourceId: source, url, status: "ok", accessedAt: "2026-12-07", text: "Exemplo sintético de norma." }];
  const reviews = [{ claim: citation.claim, provision: citation.provision, sourceId: source, retrievalId: "r1",
    reviewer: "revisão-sintética", supportsClaim: true, applicableOnFactDate: true }];
  assert.throws(() => validateEvidence(citation, [], reviews), /consulta registrada/);
  assert.throws(() => validateEvidence(citation, receipt, []), /revisão independente/);
  assert.throws(() => validateEvidence({ ...citation, source_url: "https://www.bcb.gov.br/" }, receipt, reviews), /URL divergente/);
  assert.equal(validateEvidence(citation, receipt, reviews), "verified");
});

test("accepts the official Câmara mirror and rejects a corrupt excerpt", () => {
  const source = "BR-LEI-8078-1990";
  const url = "https://www2.camara.leg.br/legin/fed/lei/1990/lei-8078-11-setembro-1990-365086-normaatualizada-pl.html";
  const citation = {
    claim: "Conclusão sintética", source_id: source, provision: "Art. teste", source_url: url, accessed_at: "2026-12-12",
    verification_status: "verified", applicable_on_fact_date: true, supporting_excerpt: "Redação sintética",
    limitations: [], retrieval_id: "r1", reviewed_by: "revisão-sintética",
  };
  const receipt = { id: "r1", sourceId: source, url, status: "ok", accessedAt: citation.accessed_at, text: citation.supporting_excerpt };
  const reviews = [{ claim: citation.claim, provision: citation.provision, sourceId: source, retrievalId: "r1",
    reviewer: citation.reviewed_by, supportsClaim: true, applicableOnFactDate: true }];
  assert.equal(validateEvidence(citation, [receipt], reviews), "verified");
  const corrupt = "Reda\uFFFD\uFFFDo sintética";
  assert.throws(() => validateEvidence({ ...citation, supporting_excerpt: corrupt },
    [{ ...receipt, text: corrupt }], reviews), /caracteres ilegíveis/);
});
