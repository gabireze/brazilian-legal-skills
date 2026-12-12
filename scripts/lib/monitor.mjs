import { createHash } from "node:crypto";
import { lookup } from "node:dns/promises";
import { request } from "node:https";
import { setTimeout as sleep } from "node:timers/promises";
import ipaddr from "ipaddr.js";
import { parse } from "parse5";
import { authorityScope, officialUrl } from "./official-url.mjs";

const excluded = new Set(["head", "script", "style", "nav", "header", "footer", "aside", "noscript", "template", "#comment"]);
const transient = new Set(["timeout", "network", "rate_limit", "server_error"]);

export function publicAddress(address) {
  return ipaddr.process(address).range() === "unicast";
}

async function httpsTransport(url, signal, maxBytes) {
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.length || !addresses.every(({ address }) => publicAddress(address))) {
    throw Object.assign(new Error("DNS fora do espaço público"), { category: "unsafe_destination" });
  }
  signal.throwIfAborted();
  // Pin the inspected address and retain hostname TLS validation. Each redirect is a fresh request.
  const [selected] = addresses;
  return new Promise((resolve, reject) => {
    const req = request(url, {
      agent: false, signal, family: selected.family,
      lookup: (_host, options, callback) => options.all
        ? callback(null, [selected]) : callback(null, selected.address, selected.family),
      headers: { "user-agent": "legal-skills-source-monitor/1.0", accept: "text/html,application/pdf,text/plain" },
    }, async (res) => {
      try {
        const { statusCode: status, headers } = res;
        if (status < 200 || status >= 300) {
          res.destroy();
          resolve({ status, headers, body: Buffer.alloc(0) });
          return;
        }
        const buffers = [];
        let length = 0;
        for await (const chunk of res) {
          length += chunk.length;
          if (length > maxBytes) {
            throw Object.assign(new Error("Resposta acima do limite"), { category: "too_large" });
          }
          buffers.push(chunk);
        }
        resolve({ status, headers, body: Buffer.concat(buffers, length) });
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
    req.end();
  });
}

function contentText(node) {
  if (excluded.has(node.nodeName)) return "";
  if (node.nodeName === "#text") return node.value;
  return (node.childNodes ?? []).map(contentText).join(" ");
}

function provisionHashes(tree) {
  const hashes = {};
  function scan(node) {
    if (excluded.has(node.nodeName)) return;
    if (["p", "h2", "h3", "h4"].includes(node.nodeName)) {
      const text = normalizeText(contentText(node));
      const article = /^Art(?:igo|\.)\s*(\d+[º°o]?)(?:\s*[-‐‑–]\s*([A-Z])\b)?/iu.exec(text);
      if (article) {
        const label = article[1].replace(/[^0-9]/g, "") + (article[2] ? "-" + article[2].toUpperCase() : "");
        hashes[label] = hashes[label] ? hash(hashes[label] + text) : hash(text);
        return;
      }
    }
    for (const child of node.childNodes ?? []) scan(child);
  }
  scan(tree);
  return hashes;
}

export function normalizeText(text) {
  return text.normalize("NFKC").replace(/\s+/gu, " ").trim();
}

export function fingerprint(headers, body, markers) {
  const type = String(headers["content-type"] ?? "").toLowerCase();
  const charset = /charset\s*=\s*["']?([^\s;"']+)/i.exec(type)?.[1]
    ?? /charset\s*=\s*["']?([\w-]+)/i.exec(body.subarray(0, 4096).toString("latin1"))?.[1] ?? "utf-8";
  if (type.includes("application/pdf") || body.subarray(0, 5).toString() === "%PDF-") {
    if (body.subarray(0, 5).toString() !== "%PDF-" || markers.length) return { category: "identity_mismatch" };
    return { category: "ok", contentType: "application/pdf", fingerprintScope: "bytes", sha256: hash(body) };
  }
  if (!type.includes("html") && !type.startsWith("text/plain")) return { category: "unexpected_content" };
  const decoded = new TextDecoder(charset).decode(body);
  const tree = type.includes("html") ? parse(decoded) : null;
  const text = normalizeText(tree ? contentText(tree) : decoded);
  const lower = text.toLocaleLowerCase("pt-BR");
  if (/^(access denied|request blocked|just a moment|captcha|acesse para continuar)\b/i.test(text)) return { category: "waf" };
  if (/^(página não encontrada|erro 404|not found|page not found|serviço indisponível)\b/i.test(text)) return { category: "identity_mismatch" };
  if (text.includes("\uFFFD")) return { category: "unexpected_content" };
  const missing = markers.filter((marker) => !lower.includes(normalizeText(marker).toLocaleLowerCase("pt-BR")));
  if (text.length < 60 && /<app-root\b|requires javascript|enable javascript|javascript é necessário/i.test(decoded)) {
    return { category: "client_rendered" };
  }
  if (text.length < 60 || missing.length) return { category: "identity_mismatch", missingMarkers: missing };
  return { category: "ok", contentType: type.split(";")[0], fingerprintScope: "normalized-text", sha256: hash(text), provisions: tree ? provisionHashes(tree) : {} };
}

function hash(data) {
  return createHash("sha256").update(data).digest("hex");
}

function categoryFor(status) {
  if ([404, 410].includes(status)) return "broken";
  if (status === 429) return "rate_limit";
  if ([401, 403].includes(status)) return "access_blocked";
  if (status >= 500) return "server_error";
  return "http_error";
}

function retryDelay(value, attempt) {
  const ms = /^\d+$/.test(value ?? "") ? Number(value) * 1000 : Date.parse(value) - Date.now();
  return Number.isFinite(ms) ? Math.max(0, ms) : 250 * (2 ** attempt);
}

export async function checkSource(entry, settings, { transport = httpsTransport, authorize = officialUrl } = {}) {
  const start = authorize(entry.url);
  let result;
  for (let attempt = 0; attempt <= settings.retries; attempt++) {
    let url = start;
    const redirects = [];
    const signal = AbortSignal.timeout(settings.timeoutMs);
    let retryAfter;
    try {
      for (;;) {
        const { status, headers, body } = await transport(url, signal, settings.maxBytes);
        result = { status, finalUrl: url.href, redirects, attempts: attempt + 1 };
        retryAfter = headers["retry-after"];
        if ([301, 302, 303, 307, 308].includes(status)) {
          let target;
          try {
            target = authorize(new URL(headers.location, url).href);
            if (!headers.location || authorityScope(start) !== authorityScope(target) || redirects.length >= 5
              || target.href === start.href || redirects.includes(target.href)) throw new Error("Redirecionamento fora do escopo");
          } catch {
            result.category = "unsafe_redirect";
            break;
          }
          redirects.push(target.href);
          url = target;
          continue;
        }
        Object.assign(result, status >= 200 && status < 300
          ? fingerprint(headers, body, entry.markers) : { category: categoryFor(status) });
        break;
      }
    } catch (error) {
      result = { status: null, finalUrl: url.href, redirects, attempts: attempt + 1,
        category: error.category ?? (signal.aborted ? "timeout" : error instanceof RangeError ? "unexpected_content" : "network") };
    }
    if (!transient.has(result.category) || attempt === settings.retries) break;
    const delay = retryDelay(retryAfter, attempt);
    if (delay > 10_000) break;
    await sleep(delay);
  }
  return { ...entry, ...result };
}

export function compare(result, previous) {
  if (result.category !== "ok") return previous?.lastGood ? { ...result, lastGood: previous.lastGood } : result;
  const lastGood = { sha256: result.sha256, finalUrl: result.finalUrl, fingerprintScope: result.fingerprintScope, provisions: result.provisions ?? {} };
  const old = previous?.lastGood;
  const change = !old ? "new_baseline"
    : old.sha256 !== result.sha256 || old.finalUrl !== result.finalUrl || old.fingerprintScope !== result.fingerprintScope
      ? "review_required" : "unchanged";
  const previousProvisions = old?.provisions ?? {};
  const changedProvisions = old?.provisions
    ? [...new Set([...Object.keys(previousProvisions), ...Object.keys(lastGood.provisions)])]
      .filter((label) => previousProvisions[label] !== lastGood.provisions[label]).sort()
    : [];
  return { ...result, lastGood, change, changedProvisions };
}
