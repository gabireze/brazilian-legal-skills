import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import MarkdownIt from "markdown-it";

const root = fileURLToPath(new URL("../", import.meta.url));
const skillsRoot = join(root, "skills");
const markdown = new MarkdownIt();
const timeoutMs = Number(process.env.LINK_CHECK_TIMEOUT_MS ?? 15000);
const concurrency = Number(process.env.LINK_CHECK_CONCURRENCY ?? 5);

function walkMarkdown(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules" || entry.name === "dist") return [];
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) return walkMarkdown(fullPath);
    return entry.isFile() && fullPath.endsWith(".md") ? [fullPath] : [];
  });
}

function collectUrls() {
  const urlMap = new Map();
  for (const file of walkMarkdown(skillsRoot)) {
    const rel = relative(root, file).replace(/\\/g, "/");
    const tokens = markdown.parse(readFileSync(file, "utf8"), {});
    for (const token of tokens) {
      for (const child of token.children ?? []) {
        if (child.type !== "link_open") continue;
        const href = child.attrGet("href");
        if (!href || !/^https?:\/\//i.test(href)) continue;
        const clean = href.split("#", 1)[0];
        if (!urlMap.has(clean)) urlMap.set(clean, new Set());
        urlMap.get(clean).add(rel);
      }
    }
  }
  return [...urlMap.entries()].sort(([a], [b]) => a.localeCompare(b));
}

async function probe(url, method) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "consumidor-cdc-skills-link-monitor/2.1 (+https://github.com/gabireze/consumidor-cdc-lgpd-marco-civil-skill)",
        accept: "text/html,application/pdf,application/xhtml+xml,*/*;q=0.8",
      },
    });
    return { status: response.status, finalUrl: response.url, error: null };
  } catch (error) {
    return { status: null, finalUrl: null, error: error.name === "AbortError" ? "timeout" : error.message };
  } finally {
    clearTimeout(timer);
  }
}

async function checkUrl(url, files) {
  let result = await probe(url, "HEAD");
  if (result.error || result.status === 405 || result.status === 403 || result.status === 400 || result.status === 501) {
    result = await probe(url, "GET");
  }

  let category = "ok";
  if (result.error) {
    category = "network_or_waf";
  } else if (result.status === 404 || result.status === 410) {
    category = "broken";
  } else if (result.status >= 400) {
    category = "network_or_waf";
  }

  return {
    url,
    files: [...files].sort(),
    status: result.status,
    error: result.error,
    category,
  };
}

async function runPool(items) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = items[index++];
      results.push(await checkUrl(current[0], current[1]));
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, worker));
  return results.sort((a, b) => a.url.localeCompare(b.url));
}

const entries = collectUrls();
const results = await runPool(entries);

const ok = results.filter((r) => r.category === "ok");
const broken = results.filter((r) => r.category === "broken");
const warnings = results.filter((r) => r.category === "network_or_waf");

const lines = [
  "# Monitoramento de links oficiais das skills",
  "",
  `- **Total de URLs únicas:** ${results.length}`,
  `- **Acessíveis (2xx/3xx):** ${ok.length}`,
  `- **Quebrados (404/410):** ${broken.length}`,
  `- **Bloqueio WAF / timeout / 403 / 5xx (rechecar no navegador):** ${warnings.length}`,
  "",
];

if (broken.length > 0) {
  lines.push("## Links quebrados (ação recomendada)", "", "| Status | URL | Arquivos |", "|---|---|---|");
  for (const item of broken) {
    lines.push(`| ${item.status} | ${item.url} | ${item.files.join(", ")} |`);
  }
  lines.push("");
}

if (warnings.length > 0) {
  lines.push("## Links com bloqueio de rede/WAF ou erro temporário", "", "| Detalhe | URL | Arquivos |", "|---|---|---|");
  for (const item of warnings) {
    lines.push(`| ${item.status ?? item.error} | ${item.url} | ${item.files.join(", ")} |`);
  }
  lines.push("");
}

const report = `${lines.join("\n")}\n`;
console.log(report);

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, report, "utf8");
}

if (process.argv.includes("--strict") && broken.length > 0) {
  process.exitCode = 1;
}
