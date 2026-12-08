import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { parseArgs } from "node:util";
import { readJson, schema } from "./lib/schemas.mjs";
import { registry } from "./lib/legal-sources.mjs";

const catalog = readJson(new URL("../audit/catalog.json", import.meta.url));
const validate = schema("audit-finding");
const byId = new Map(catalog.map((rule) => [rule.id, rule]));
if (byId.size !== catalog.length) throw new Error("IDs repetidos no catálogo.");
for (const rule of catalog) {
  if (!rule.legal_basis.every((id) => registry.has(id))) throw new Error(`Fonte desconhecida em ${rule.id}`);
  validate({
    rule_id: rule.id, severity: rule.severity, confidence: rule.confidence, status: "potential_risk",
    location: { file: "synthetic.ts", line: 1 }, evidence: rule.title, legal_basis: rule.legal_basis,
    recommendation: rule.recommendation, verification: rule.verification, requires_legal_review: true,
  });
}

const { values } = parseArgs({ options: {
  semgrep: { type: "string" }, json: { type: "string" }, sarif: { type: "string" }, "check-catalog": { type: "boolean" },
} });
if (!values["check-catalog"]) {
  if (!values.semgrep || !values.json) throw new Error("Informe --semgrep resultado.json e --json achados.json.");
  const scan = readJson(values.semgrep);
  if (!Array.isArray(scan.results) || !Array.isArray(scan.errors) || scan.errors.length) {
    throw new Error("A análise Semgrep retornou um relatório incompleto ou com erros.");
  }
  const findings = [];
  const seen = new Set();
  for (const match of scan.results) {
    const id = match.check_id?.split(".").at(-1);
    const rule = byId.get(id);
    if (rule?.analysis !== "pattern") throw new Error(`Regra de scanner fora do catálogo: ${id}`);
    const file = match.path.replaceAll("\\", "/").replace(/^\.\//, "");
    if (!file || /^[a-z]+:/i.test(file) || file.split("/").some((part) => !part || part === "." || part === "..")
      || /[\u0000-\u001f]/.test(file)) throw new Error("Caminho de evidência deve ser relativo à raiz auditada.");
    const line = match.start.line;
    const key = JSON.stringify([id, file, line]);
    if (seen.has(key)) continue;
    seen.add(key);
    findings.push(validate({
      rule_id: id, severity: rule.severity, confidence: rule.confidence, status: "potential_risk",
      location: { file, line }, evidence: rule.title, legal_basis: rule.legal_basis,
      recommendation: rule.recommendation, verification: rule.verification, requires_legal_review: true,
    }));
  }
  findings.sort((a, b) => a.location.file.localeCompare(b.location.file) || a.location.line - b.location.line
    || a.rule_id.localeCompare(b.rule_id));
  function write(path, value) {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
  }
  write(values.json, { version: 1, findings });
  if (values.sarif) {
    write(values.sarif, { version: "2.1.0", runs: [{
      tool: { driver: { name: "Brazilian Legal & Compliance Skills", rules: catalog.map(({ id, title }) => ({ id, shortDescription: { text: title } })) } },
      results: findings.map(({ rule_id, evidence, location, recommendation, verification }) => ({
        ruleId: rule_id, level: "warning",
        message: { text: `${evidence}. ${recommendation} ${verification}` },
        locations: [{ physicalLocation: {
          artifactLocation: { uri: location.file.split("/").map(encodeURIComponent).join("/"), uriBaseId: "%SRCROOT%" },
          region: { startLine: location.line },
        } }],
      })),
    }] });
  }
}
