import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { isEntryPoint } from "./lib/entry-point.mjs";
import { readJson, schema } from "./lib/schemas.mjs";
import { registry } from "./lib/legal-sources.mjs";

export const catalog = readJson(new URL("../audit/catalog.json", import.meta.url));
const validate = schema("audit-finding");
export const byId = new Map(catalog.map((rule) => [rule.id, rule]));

export function checkCatalog() {
  if (byId.size !== catalog.length) throw new Error("IDs repetidos no catálogo.");
  for (const rule of catalog) {
    if (!rule.legal_basis.every((id) => registry.has(id))) throw new Error(`Fonte desconhecida em ${rule.id}`);
    validate({
      rule_id: rule.id, severity: rule.severity, confidence: rule.confidence, status: "potential_risk",
      location: { file: "synthetic.ts", line: 1 }, evidence: rule.title, legal_basis: rule.legal_basis,
      recommendation: rule.recommendation, verification: rule.verification, requires_legal_review: true,
    });
  }
}

function normalizeRelativeFile(rawPath) {
  const file = String(rawPath ?? "").replaceAll("\\", "/").replace(/^\.\//, "");
  if (!file || /^[a-z]+:/i.test(file) || file.split("/").some((part) => !part || part === "." || part === "..")
    || /[\u0000-\u001f]/.test(file)) {
    throw new Error("Caminho de evidência deve ser relativo à raiz auditada.");
  }
  return file;
}

function resolveCatalogId(rawCheckId, metadata) {
  if (metadata?.catalog_id && byId.has(metadata.catalog_id)) return metadata.catalog_id;
  const tail = String(rawCheckId ?? "").split(".").at(-1);
  if (byId.has(tail)) return tail;
  const base = tail.replace(/-(?:PY|PHP|CS)$/i, "");
  return base;
}

export function importSemgrep(scan) {
  if (!Array.isArray(scan?.results) || !Array.isArray(scan?.errors) || scan.errors.length) {
    throw new Error("A análise Semgrep retornou um relatório incompleto ou com erros.");
  }
  const findings = [];
  for (const match of scan.results) {
    const id = resolveCatalogId(match.check_id, match.extra?.metadata);
    const rule = byId.get(id);
    if (rule?.analysis !== "pattern") throw new Error(`Regra de scanner fora do catálogo: ${id}`);
    const file = normalizeRelativeFile(match.path);
    const line = match.start?.line;
    findings.push(validate({
      rule_id: id, severity: rule.severity, confidence: rule.confidence, status: "potential_risk",
      location: { file, line }, evidence: rule.title, legal_basis: rule.legal_basis,
      recommendation: rule.recommendation, verification: rule.verification, requires_legal_review: true,
    }));
  }
  return findings;
}

export function importGitleaks(report) {
  if (!Array.isArray(report)) {
    throw new Error("O relatório Gitleaks deve ser um array JSON.");
  }
  const rule = byId.get("LGPD-005");
  const findings = [];
  for (const item of report) {
    const file = normalizeRelativeFile(item.File ?? item.file);
    const line = Number.isInteger(item.StartLine) && item.StartLine >= 1 ? item.StartLine : 1;
    const detector = typeof item.RuleID === "string" && item.RuleID.trim() ? item.RuleID.trim() : "secret-pattern";
    // Never copy item.Secret or item.Match into findings or SARIF output.
    findings.push(validate({
      rule_id: rule.id,
      severity: rule.severity,
      confidence: rule.confidence,
      status: "potential_risk",
      location: { file, line },
      evidence: `${rule.title} (detector: ${detector}; valor omitido).`,
      legal_basis: rule.legal_basis,
      recommendation: rule.recommendation,
      verification: rule.verification,
      requires_legal_review: true,
    }));
  }
  return findings;
}

export function importAxe(report, { sourceFile = "ui/checkout" } = {}) {
  if (!report || !Array.isArray(report.violations)) {
    throw new Error("O relatório axe-core deve conter o array violations.");
  }
  const rule = byId.get("CDC-004");
  const file = normalizeRelativeFile(sourceFile);
  const findings = [];
  for (const [index, violation] of report.violations.entries()) {
    const axeId = typeof violation.id === "string" && violation.id.trim() ? violation.id.trim() : `axe-${index + 1}`;
    const impact = typeof violation.impact === "string" ? violation.impact : "moderate";
    const severity = ["critical", "serious"].includes(impact) ? "high" : impact === "minor" ? "low" : "medium";
    const nodes = Array.isArray(violation.nodes) ? violation.nodes.length : 1;
    findings.push(validate({
      rule_id: rule.id,
      severity,
      confidence: rule.confidence,
      status: "potential_risk",
      location: { file, line: index + 1 },
      evidence: `${rule.title} (axe: ${axeId}, impacto: ${impact}, elementos: ${nodes}).`,
      legal_basis: rule.legal_basis,
      recommendation: rule.recommendation,
      verification: rule.verification,
      requires_legal_review: true,
    }));
  }
  return findings;
}

export function deduplicateAndSort(findings) {
  const seen = new Set();
  const unique = [];
  for (const finding of findings) {
    const key = JSON.stringify([finding.rule_id, finding.location.file, finding.location.line, finding.evidence]);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(finding);
  }
  unique.sort((a, b) => a.location.file.localeCompare(b.location.file)
    || a.location.line - b.location.line
    || a.rule_id.localeCompare(b.rule_id));
  return unique;
}

export function buildSarif(findings) {
  return {
    version: "2.1.0",
    runs: [{
      tool: {
        driver: {
          name: "Brazilian Legal & Compliance Skills",
          rules: catalog.map(({ id, title }) => ({ id, shortDescription: { text: title } })),
        },
      },
      results: findings.map(({ rule_id, severity, evidence, location, recommendation, verification }) => ({
        ruleId: rule_id,
        level: severity === "high" ? "error" : severity === "medium" ? "warning" : "note",
        message: { text: `${evidence}. ${recommendation} ${verification}` },
        locations: [{
          physicalLocation: {
            artifactLocation: { uri: location.file.split("/").map(encodeURIComponent).join("/"), uriBaseId: "%SRCROOT%" },
            region: { startLine: location.line },
          },
        }],
      })),
    }],
  };
}

checkCatalog();

if (isEntryPoint(import.meta)) {
  const { values } = parseArgs({
    options: {
      semgrep: { type: "string" },
      gitleaks: { type: "string" },
      axe: { type: "string" },
      "axe-target": { type: "string", default: "ui/checkout" },
      json: { type: "string" },
      sarif: { type: "string" },
      "check-catalog": { type: "boolean" },
    },
  });
  if (!values["check-catalog"]) {
    if ((!values.semgrep && !values.gitleaks && !values.axe) || !values.json) {
      throw new Error("Informe pelo menos uma entrada (--semgrep, --gitleaks ou --axe) e --json achados.json.");
    }
    const collected = [];
    if (values.semgrep) collected.push(...importSemgrep(readJson(values.semgrep)));
    if (values.gitleaks) collected.push(...importGitleaks(readJson(values.gitleaks)));
    if (values.axe) collected.push(...importAxe(readJson(values.axe), { sourceFile: values["axe-target"] }));
    const findings = deduplicateAndSort(collected);
    const write = (path, value) => {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
    };
    write(values.json, { version: 1, findings });
    if (values.sarif) write(values.sarif, buildSarif(findings));
  }
}
