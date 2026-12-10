import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { isEntryPoint } from "./lib/entry-point.mjs";
import { registry } from "./lib/legal-sources.mjs";

const ajv = new Ajv({ allErrors: true, strict: true });
addFormats(ajv);
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
const templates = new URL("../skills/", import.meta.url);
export const validators = new Map();

for (const skill of readdirSync(templates, { withFileTypes: true })) {
  if (!skill.isDirectory()) continue;
  const root = new URL(`${skill.name}/`, templates);
  if (!readdirSync(root).includes("assets")) continue;
  const assetFiles = readdirSync(new URL("assets/", root));
  const markdownTemplates = assetFiles.filter((name) => name.endsWith(".md") && name !== "modelos-estruturados.md");
  const schemas = new Set(assetFiles.filter((name) => name.endsWith(".schema.json")));
  for (const filename of markdownTemplates) {
    const schemaName = filename.replace(/\.md$/, ".schema.json");
    if (!schemas.has(schemaName)) {
      throw new Error(`Modelo sem schema correspondente: ${skill.name}/assets/${filename}`);
    }
  }
  for (const filename of schemas) {
    const template = filename.replace(/\.schema\.json$/, "");
    // Ensure every structured model ships with its human-editable counterpart.
    readFileSync(new URL(`assets/${template}.md`, root), "utf8");
    if (validators.has(template)) throw new Error(`ID duplicado de modelo: ${template}`);
    validators.set(template, ajv.compile(read(new URL(`assets/${filename}`, root))));
  }
}

function luhnValid(digits) {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function auditDraft(text, { knownSourceIds = registry } = {}) {
  const issues = [];
  const withoutLinks = text.replace(/\[[^\]]+\]\([^)]+\)/g, "");
  const placeholders = [...withoutLinks.matchAll(/\[([^\]\n]{2,120})\]|\{\{([^}\n]{1,80})\}\}/g)]
    .map((m) => m[0])
    .filter((token) => !/^\[[ xX]\]$/.test(token));
  if (placeholders.length > 0) {
    issues.push({ type: "unfilled_placeholder", count: placeholders.length, samples: placeholders.slice(0, 5) });
  }
  if (/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(text)) {
    issues.push({ type: "unmasked_cpf", message: "CPF em texto claro encontrado na minuta." });
  }
  const cardMatches = [...text.matchAll(/\b(?:\d[ -]?){13,19}\b/g)]
    .map((m) => m[0].replace(/\D/g, ""))
    .filter((digits) => digits.length >= 13 && digits.length <= 19 && luhnValid(digits));
  if (cardMatches.length > 0) {
    issues.push({ type: "unmasked_payment_card", message: "Possível número de cartão sem mascaramento encontrado." });
  }
  if (/\b(?:sk-[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16}|Bearer\s+[A-Za-z0-9._-]{20,})\b/.test(text)) {
    issues.push({ type: "exposed_secret", message: "Possível segredo ou token encontrado na minuta." });
  }
  const unknownSources = [...new Set([...text.matchAll(/\bBR-(?:LEI|DECRETO|STF|STJ|ANPD|CANAL)-[A-Z0-9-]+\b/g)].map((m) => m[0]))]
    .filter((id) => !knownSourceIds.has(id));
  if (unknownSources.length > 0) {
    issues.push({ type: "unknown_source_id", ids: unknownSources });
  }
  return { ok: issues.length === 0, issues };
}

if (isEntryPoint(import.meta)) {
  const [id, input] = process.argv.slice(2);
  if (id === "--list") {
    console.log([...validators.keys()].sort().join("\n"));
  } else if (id === "--check-draft") {
    if (!input) throw new Error("Informe o caminho da minuta Markdown após --check-draft.");
    const report = auditDraft(readFileSync(pathToFileURL(resolve(input)), "utf8"));
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } else if (id !== "--check") {
    if (!validators.has(id) || !input) {
      throw new Error("Informe o ID de modelo e o caminho do JSON, --list, --check ou --check-draft arquivo.md.");
    }
    const validate = validators.get(id);
    if (!validate(read(pathToFileURL(resolve(input))))) {
      console.error(ajv.errorsText(validate.errors));
      process.exitCode = 1;
    } else console.log("Campos válidos para a minuta.");
  }
}
