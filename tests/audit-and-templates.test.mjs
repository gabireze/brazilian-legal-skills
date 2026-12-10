import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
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
  assert.equal(brazilNationalHolidays(2026).has("2026-04-03"), false);
  assert.ok(brazilNationalHolidays(2026).has("2026-11-20")); // Consciência Negra (Lei 14.759/2023)
  assert.equal(brazilNationalHolidays(2023).has("2023-11-20"), false);

  const anpdPreset = { preset: "anpd-incidente-geral" };
  const anpdBase = deadline("2026-04-02", undefined, anpdPreset);
  assert.equal(anpdBase.nominalEnd, "2026-04-07");
  assert.equal(anpdBase.calculationStatus, "mathematical_calculation_only");
  assert.equal(anpdBase.legalConfirmationRequired, true);
  assert.equal(anpdBase.calendar.id, "br-national-fixed");
  assert.equal(anpdBase.calendar.version, "2024.1");
  assert.equal(anpdBase.calendar.completeness, "partial_fixed_national_only");
  assert.deepEqual(anpdBase.calendar.holidaysApplied, []);
  assert.equal(anpdBase.legalRule.preset, "anpd-incidente-geral");

  const anpd = deadline("2026-04-02", undefined, { ...anpdPreset, extraHolidays: ["2026-04-03", "2026-04-03", "2026-04-04"] });
  assert.equal(anpd.nominalEnd, "2026-04-08");
  assert.equal(anpd.effectiveEnd, "2026-04-08");
  assert.equal(anpd.sourceId, "BR-ANPD-RES-15-2024");
  assert.equal(anpd.calendar.completeness, "partial_fixed_national_plus_extras");
  assert.deepEqual(anpd.calendar.extraHolidaysProvided, ["2026-04-03", "2026-04-04"]);
  // 2026-04-04 is Saturday, so only Friday 2026-04-03 appears in holidaysApplied.
  assert.deepEqual(anpd.calendar.holidaysApplied, [{ date: "2026-04-03", sources: ["extra"] }]);

  // Year transition: Dec 30 -> skips Jan 1 (2027 national fixed holiday) and records it in holidaysApplied.
  const yearTransition = deadline("2026-12-30", 3, { mode: "business" });
  assert.equal(yearTransition.nominalEnd, "2027-01-05");
  assert.deepEqual(yearTransition.calendar.holidaysApplied, [{ date: "2027-01-01", sources: ["national_fixed"] }]);
  assert.equal(yearTransition.legalRule, null);

  // Consciência Negra transition (2023 vs 2024):
  const beforeLaw = deadline("2023-11-17", 2, { mode: "business" });
  assert.equal(beforeLaw.nominalEnd, "2023-11-21");
  assert.deepEqual(beforeLaw.calendar.holidaysApplied, []);
  const afterLaw = deadline("2024-11-19", 2, { mode: "business" });
  assert.equal(afterLaw.nominalEnd, "2024-11-22");
  assert.deepEqual(afterLaw.calendar.holidaysApplied, [{ date: "2024-11-20", sources: ["national_fixed"] }]);

  // Extra local holiday extends business day calculation
  const withLocalHoliday = deadline("2026-04-02", 3, { mode: "business", extraHolidays: ["2026-04-03", "2026-04-06"] });
  assert.equal(withLocalHoliday.nominalEnd, "2026-04-09");
  assert.deepEqual(withLocalHoliday.calendar.holidaysApplied, [
    { date: "2026-04-03", sources: ["extra"] },
    { date: "2026-04-06", sources: ["extra"] },
  ]);

  // Calendar deadline landing on Saturday extends to Monday when requested, and skips Monday extra holiday too
  const extended = deadline("2026-04-04", 7, { mode: "calendar", extendToBusinessDay: true, extraHolidays: ["2026-04-13"] });
  assert.equal(extended.nominalEnd, "2026-04-11"); // Saturday
  assert.equal(extended.effectiveEnd, "2026-04-14"); // Tuesday (skipped Mon extra holiday)
  assert.equal(extended.extendedToBusinessDay, true);
  assert.deepEqual(extended.calendar.holidaysApplied, [{ date: "2026-04-13", sources: ["extra"] }]);

  const lgpd = deadline("2026-03-27", undefined, { preset: "lgpd-acesso-completo" });
  assert.equal(lgpd.effectiveEnd, "2026-04-11");
  assert.equal(lgpd.calendar.completeness, "not_applicable_calendar_days");
  assert.equal(lgpd.calendar.usedForCalculation, false);
});

test("deadline rejects rules inconsistent with a legal preset through the API and CLI", () => {
  const preset = "cdc-arrependimento";
  const start = "2026-12-08";
  assert.throws(() => deadline(start, 90, { preset }), /incompatíveis/);
  assert.throws(() => deadline(start, 7, { preset, mode: "business" }), /incompatíveis/);
  assert.throws(() => deadline(start, 7, { preset, extendToBusinessDay: true }), /incompatíveis/);
  assert.throws(() => deadline(start, 7, { preset: "constructor" }), /desconhecido/);
  assert.equal(deadline(start, 90).sourceId, undefined);

  const script = fileURLToPath(new URL("../scripts/calculate-deadline.mjs", import.meta.url));
  const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  const success = run("--preset", preset, "--start", start, "--days", "7");
  assert.equal(success.status, 0, success.stderr);
  const result = JSON.parse(success.stdout);
  assert.equal(result.days, 7);
  assert.equal(result.provision, "Art. 49");
  assert.equal(result.applicability, LEGAL_PRESETS[preset].applicability);
  const invalid = run("--preset", preset, "--start", start, "--days", "90");
  assert.notEqual(invalid.status, 0);
  assert.equal(invalid.stdout, "");
  assert.match(invalid.stderr, /incompatíveis/);
});
