import { officialUrl } from "../../scripts/lib/official-url.mjs";
import { registry } from "../../scripts/lib/legal-sources.mjs";

const capabilities = new Set(["search", "fetchDocument", "verifyCitation"]);
const states = new Set(["ok", "unavailable", "partially_verified"]);

export function researchSession({ providers, maxCalls, maxMicroUsd }) {
  if (!Array.isArray(providers) || !Number.isSafeInteger(maxCalls) || maxCalls < 0
    || !Number.isSafeInteger(maxMicroUsd) || maxMicroUsd < 0) throw new Error("Limite de pesquisa inválido.");
  const tools = new Map();
  for (const provider of providers) {
    for (const tool of provider.tools) {
      if (!capabilities.has(tool.capability) || !Number.isSafeInteger(tool.maxMicroUsd)
        || tool.maxMicroUsd < 0 || typeof tool.run !== "function") throw new Error("Capacidade não permitida ou sem orçamento.");
      if (!tools.has(tool.capability)) tools.set(tool.capability, []);
      tools.get(tool.capability).push({ ...tool, provider: provider.id });
    }
  }
  let calls = 0;
  let reserved = 0;
  const audit = [];

  function query(capability, source) {
    if (capability === "search") {
      return { query: `${source.authority} ${source.id} ${source.title}`, jurisdiction: source.jurisdiction };
    }
    return { sourceId: source.id, url: officialUrl(source.sources[0].url).href };
  }

  return {
    async run(capability, sourceId) {
      const source = registry.get(sourceId);
      if (!capabilities.has(capability) || !source) throw new Error("Informe uma capacidade prevista e uma fonte registrada.");
      const options = tools.get(capability) ?? [];
      for (const tool of options) {
        if (calls >= maxCalls || reserved + tool.maxMicroUsd > maxMicroUsd) continue;
        calls++;
        reserved += tool.maxMicroUsd;
        const record = { provider: tool.provider, tool: tool.id, sourceId, capability,
          maxMicroUsd: tool.maxMicroUsd, requestedAt: new Date().toISOString() };
        try {
          const result = await tool.run(query(capability, source));
          if (!states.has(result?.status)) throw new Error("Estado de pesquisa inválido.");
          const urls = (result.urls ?? []).map((url) => officialUrl(url).href);
          if (capability !== "search" && result.status !== "unavailable") {
            const endpoints = new Set(source.sources.map((entry) => officialUrl(entry.url).href));
            if (!urls.length || urls.some((url) => !endpoints.has(url))) throw new Error("Identidade documental divergente.");
          }
          audit.push({ ...record, status: result.status, urls });
          if (result.status !== "unavailable") return { status: result.status, urls, evidenceId: result.evidenceId ?? null };
        } catch {
          audit.push({ ...record, status: "unavailable", urls: [] });
        }
      }
      return { status: "unavailable", urls: source.sources.map(({ url }) => url), evidenceId: null };
    },
    report() {
      return { calls, reservedMicroUsd: reserved, observations: structuredClone(audit) };
    },
  };
}
