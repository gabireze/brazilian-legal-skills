import assert from "node:assert/strict";
import { test } from "node:test";
import { auditDraft, validators } from "../scripts/validate-template.mjs";
import { buildSarif, deduplicateAndSort, importAxe, importGitleaks, importSemgrep } from "../scripts/audit-findings.mjs";
import { brazilNationalHolidays, deadline, LEGAL_PRESETS } from "../scripts/calculate-deadline.mjs";

test("all 20 editable templates have strict schemas and draft auditing catches leaks and placeholders", () => {
  assert.equal(validators.size, 20);
  const dirty = auditDraft("Olá [nome], CPF 123.456.789-00, chave sk-TestSecretValue1234567890, fonte BR-LEI-99999-2099.");
  assert.equal(dirty.ok, false);
  const types = new Set(dirty.issues.map((item) => item.type));
  assert.ok(types.has("unfilled_placeholder"));
  assert.ok(types.has("unmasked_cpf"));
  assert.ok(types.has("exposed_secret"));
  assert.ok(types.has("unknown_source_id"));

  const clean = auditDraft("Minuta revisada com fonte `BR-LEI-8078-1990` e [link oficial](https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm).");
  assert.equal(clean.ok, true);
  assert.deepEqual(clean.issues, []);
});

test("hybrid audit imports Semgrep (JS/TS and Python), redacts Gitleaks secrets and normalizes axe-core into SARIF", () => {
  const semgrepFindings = importSemgrep({
    errors: [],
    results: [
      { check_id: "audit.LGPD-001-PY", path: "backend/logger.py", start: { line: 12 }, extra: { metadata: { catalog_id: "LGPD-001" } } },
      { check_id: "audit.CDC-003", path: "frontend/checkout.tsx", start: { line: 88 } },
      { check_id: "audit.ECA-002-PY", path: "backend/events.py", start: { line: 45 }, extra: { metadata: { catalog_id: "ECA-002" } } },
    ],
  });
  assert.equal(semgrepFindings.length, 3);
  assert.deepEqual(semgrepFindings.map((f) => f.rule_id), ["LGPD-001", "CDC-003", "ECA-002"]);

  const secretValue = "AKIAIOSFODNN7EXAMPLE_DO_NOT_LEAK";
  const gitleaksFindings = importGitleaks([
    { File: "config/dev.env", StartLine: 4, RuleID: "aws-access-token", Secret: secretValue, Match: `KEY=${secretValue}` },
  ]);
  assert.equal(gitleaksFindings.length, 1);
  assert.equal(gitleaksFindings[0].rule_id, "LGPD-005");
  assert.equal(JSON.stringify(gitleaksFindings).includes(secretValue), false);

  const axeFindings = importAxe({
    violations: [
      { id: "button-name", impact: "serious", nodes: [{ html: "<button></button>" }, { html: "<button></button>" }] },
      { id: "color-contrast", impact: "minor", nodes: [{ html: "<span>x</span>" }] },
    ],
  }, { sourceFile: "ui/checkout" });
  assert.equal(axeFindings.length, 2);
  assert.equal(axeFindings[0].rule_id, "CDC-004");
  assert.equal(axeFindings[0].severity, "high");
  assert.equal(axeFindings[1].severity, "low");

  const merged = deduplicateAndSort([...semgrepFindings, ...gitleaksFindings, ...axeFindings, ...gitleaksFindings]);
  assert.equal(merged.length, 6);
  const sarif = buildSarif(merged);
  assert.equal(sarif.version, "2.1.0");
  assert.equal(sarif.runs[0].results.length, 6);
  assert.equal(JSON.stringify(sarif).includes(secretValue), false);
});

test("deadline calculator supports Brazilian business days, national holidays, rollover extension and presets", () => {
  assert.ok(brazilNationalHolidays(2026).has("2026-04-03")); // Sexta-Feira Santa 2026
  assert.ok(brazilNationalHolidays(2026).has("2026-11-20")); // Consciência Negra (Lei 14.759/2023)
  assert.equal(brazilNationalHolidays(2023).has("2023-11-20"), false);

  // 2026-04-02 (Thu) + 3 business days -> skips Apr 3 (Good Friday), Apr 4 (Sat), Apr 5 (Sun) -> Apr 6, 7, 8
  const anpd = deadline("2026-04-02", LEGAL_PRESETS["anpd-incidente-geral"].days, {
    mode: "business",
    preset: "anpd-incidente-geral",
  });
  assert.equal(anpd.nominalEnd, "2026-04-08");
  assert.equal(anpd.effectiveEnd, "2026-04-08");
  assert.equal(anpd.sourceId, "BR-ANPD-RES-15-2024");

  // Extra local holiday extends business day calculation
  const withLocalHoliday = deadline("2026-04-02", 3, { mode: "business", extraHolidays: ["2026-04-06"] });
  assert.equal(withLocalHoliday.nominalEnd, "2026-04-09");

  // Calendar deadline landing on Saturday extends to Monday when requested
  const extended = deadline("2026-04-04", 7, { mode: "calendar", extendToBusinessDay: true });
  assert.equal(extended.nominalEnd, "2026-04-11"); // Saturday
  assert.equal(extended.effectiveEnd, "2026-04-13"); // Monday
  assert.equal(extended.extendedToBusinessDay, true);
});
