import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { extractLinks } from "./lib/markdown.mjs";
import { checkSource, compare } from "./lib/monitor.mjs";
import { officialUrl } from "./lib/official-url.mjs";
import { registry } from "./lib/legal-sources.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const { values } = parseArgs({ options: {
  strict: { type: "boolean" }, json: { type: "string" }, baseline: { type: "string" },
  frequency: { type: "string", default: "all" }, "fail-on": { type: "string", multiple: true },
} });
if (!["weekly", "monthly", "all"].includes(values.frequency)) throw new Error("Frequência inválida.");

function envInt(name, fallback, min, max) {
  const raw = process.env[name] ?? String(fallback);
  const value = Number(raw);
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`${name} deve ser inteiro entre ${min} e ${max}.`);
  }
  return value;
}

const settings = {
  timeoutMs: envInt("LINK_CHECK_TIMEOUT_MS", 12000, 50, 120000),
  retries: envInt("LINK_CHECK_RETRIES", 1, 0, 4),
  maxBytes: envInt("LINK_CHECK_MAX_BYTES", 5_000_000, 1024, 25_000_000),
};
const concurrency = envInt("LINK_CHECK_CONCURRENCY", 5, 1, 30);
const monitored = new Map();

function record(raw) {
  const url = officialUrl(raw);
  url.hash = "";
  if (!monitored.has(url.href)) monitored.set(url.href, { url: url.href, files: [], sourceIds: [], markers: [], frequency: "monthly" });
  return monitored.get(url.href);
}

for (const source of registry.values()) {
  for (const endpoint of source.sources) {
    const target = record(endpoint.url);
    if (!target.sourceIds.includes(source.id)) target.sourceIds.push(source.id);
    if (endpoint === source.sources[0] || endpoint.role === "texto oficial alternativo") {
      target.markers.push(...source.monitor.markers);
    }
    if (source.monitor.frequency === "weekly") target.frequency = "weekly";
  }
}

function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name);
    if (entry.isDirectory()) scan(file);
    if (!entry.isFile() || !file.endsWith(".md")) continue;
    for (const link of extractLinks(readFileSync(file, "utf8"))) {
      if (!/^https:\/\//i.test(link)) continue;
      try {
        const row = record(link);
        const path = relative(root, file).replaceAll("\\", "/");
        if (!row.files.includes(path)) row.files.push(path);
      } catch {
        // Only the named authorities are fetched. New registry URLs are validated by generate-reference-data.
      }
    }
  }
}
scan(join(root, "skills"));

const priorReport = values.baseline && existsSync(values.baseline)
  ? JSON.parse(readFileSync(values.baseline, "utf8")) : { version: 1, results: [] };
if (priorReport.version !== 1 || !Array.isArray(priorReport.results)) throw new Error("Formato de baseline incompatível.");
const previous = new Map(priorReport.results.map((row) => [row.url, row]));
const queue = [...monitored.values()].filter(({ frequency }) => values.frequency === "all" || frequency === values.frequency);
const results = [];
const checkedAt = new Date().toISOString();

await Promise.all(Array.from({ length: Math.min(concurrency, queue.length) }, async () => {
  for (let entry = queue.pop(); entry; entry = queue.pop()) {
    const current = await checkSource(entry, settings);
    results.push({ ...compare(current, previous.get(entry.url)), checkedAt });
  }
}));
results.sort((a, b) => a.url.localeCompare(b.url));
const current = new Map(results.map((row) => [row.url, row]));
const history = [...monitored.keys()].sort().map((url) => current.get(url) ?? previous.get(url)).filter(Boolean);
const counts = {};
for (const row of results) counts[row.category] = (counts[row.category] ?? 0) + 1;

// Roll up coverage per logical legal source ID.
const byUrl = new Map(history.map((row) => [row.url, row]));
const sourceCoverage = [...registry.values()].map((source) => {
  const endpoints = source.sources.map(({ url }) => {
    const clean = officialUrl(url);
    clean.hash = "";
    return byUrl.get(clean.href);
  }).filter(Boolean);
  const ok = endpoints.some((row) => row.category === "ok");
  const reviewRequired = endpoints.some((row) => row.change === "review_required");
  const changedProvisions = [...new Set(endpoints.flatMap((row) => row.changedProvisions ?? []))].sort();
  return {
    id: source.id,
    frequency: source.monitor.frequency,
    status: reviewRequired ? "review_required" : ok ? "ok" : (endpoints[0]?.category ?? "unchecked"),
    changedProvisions,
  };
}).sort((a, b) => a.id.localeCompare(b.id));

const sourceCounts = {};
for (const item of sourceCoverage) sourceCounts[item.status] = (sourceCounts[item.status] ?? 0) + 1;

const lines = ["# Monitoramento de fontes oficiais", "", `URLs consultadas: ${results.length} · Fontes registradas: ${sourceCoverage.length}`, "",
  "## Resumo por URL", "",
  ...Object.entries(counts).sort().map(([category, count]) => `- ${category}: ${count}`), "",
  "## Cobertura por fonte registrada", "",
  ...Object.entries(sourceCounts).sort().map(([status, count]) => `- ${status}: ${count}`), "",
  "## Itens para revisão", "", "| Estado | Fonte | URL final | Dispositivos alterados |", "| --- | --- | --- | --- |"];
const escape = (url) => url.replaceAll("|", "%7C").replaceAll("<", "%3C").replaceAll(">", "%3E");
for (const row of results) {
  if (row.category !== "ok" || row.change === "review_required") {
    const provisions = row.changedProvisions?.length ? row.changedProvisions.map((p) => `Art. ${p}`).join(", ") : "—";
    lines.push(`| ${row.category === "ok" ? row.change : row.category} | <${escape(row.url)}> | <${escape(row.finalUrl)}> | ${provisions} |`);
  }
}
const report = lines.join("\n") + "\n";
console.log(report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
if (values.json) {
  mkdirSync(dirname(values.json), { recursive: true });
  writeFileSync(values.json, JSON.stringify({
    version: 1, checkedAt, counts, sourceCounts, sourceCoverage, results: history,
  }, null, 2) + "\n");
}
const failureCategories = new Set(values["fail-on"]?.flatMap((value) => value.split(",")));
if (values.strict) failureCategories.add("broken");
if (results.some((row) => failureCategories.has(row.category) || failureCategories.has(row.change))) process.exitCode = 1;
