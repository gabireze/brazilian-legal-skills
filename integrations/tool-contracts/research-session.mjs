import { validateEvidence } from "../../evals/assertions/evidence.mjs";
import { isRegisteredDocument, officialUrl } from "../../scripts/lib/official-url.mjs";
import { registry } from "../../scripts/lib/legal-sources.mjs";
import { SensitiveDataError, assertMinimizedExternalText } from "../../scripts/lib/sensitive-data.mjs";

const capabilities = new Set(["search", "fetchDocument", "verifyCitation"]);
const states = new Set(["ok", "unavailable", "partially_verified"]);
const nonblank = (value) => typeof value === "string" && value.trim().length > 0;
const validCost = (value) => Number.isSafeInteger(value) && value >= 0;

export const RESEARCH_TRUST_BOUNDARY = Object.freeze({
  verifiedLocally: [
    "registered_source_and_official_url_identity",
    "citation_json_schema_compliance",
    "normalized_excerpt_presence_in_supplied_receipt",
    "claim_provision_date_and_reviewer_linkage_against_supplied_reviews",
    "pre_transmission_pattern_guard_for_pii_and_secrets",
  ],
  requiresTrustedExternalComponents: [
    "provider_transport_dns_and_tls_enforcement",
    "cryptographic_authenticity_of_retrieved_document_content",
    "identity_independence_and_legal_qualification_of_reviewer",
    "semantic_anonymization_beyond_deterministic_patterns",
  ],
});

export function researchSession({ providers, maxCalls, maxMicroUsd, reviews = [] }) {
  if (!Array.isArray(providers) || !Number.isSafeInteger(maxCalls) || maxCalls < 0
    || !Number.isSafeInteger(maxMicroUsd) || maxMicroUsd < 0) throw new Error("Limite de pesquisa inválido.");
  const tools = new Map();
  for (const provider of providers) {
    for (const tool of provider.tools) {
      if (!capabilities.has(tool.capability) || !validCost(tool.maxMicroUsd) || typeof tool.run !== "function"
        || (tool.estimatedMicroUsd != null && (!validCost(tool.estimatedMicroUsd) || tool.estimatedMicroUsd > tool.maxMicroUsd))) {
        throw new Error("Capacidade não permitida ou sem orçamento válido.");
      }
      if (!tools.has(tool.capability)) tools.set(tool.capability, []);
      tools.get(tool.capability).push({ ...tool, provider: provider.id });
    }
  }
  let calls = 0;
  let reserved = 0;
  let overBudget = false;
  const audit = [];
  const blockedPrechecks = [];

  function query(capability, source, citation) {
    if (capability === "search") {
      return { query: `${source.authority} ${source.id} ${source.title}`, jurisdiction: source.jurisdiction };
    }
    const document = { sourceId: source.id, url: officialUrl(source.sources[0].url).href };
    if (capability !== "verifyCitation") return document;

    const { provision, claim, applicableOn, supportingExcerpt } = citation ?? {};
    const date = new Date(`${applicableOn}T00:00:00Z`);
    if (!nonblank(provision) || !nonblank(claim) || !/^\d{4}-\d{2}-\d{2}$/.test(applicableOn ?? "")
      || !Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== applicableOn
      || (supportingExcerpt != null && !nonblank(supportingExcerpt))) {
      throw new Error("Informe dispositivo, alegação minimizada e data dos fatos (AAAA-MM-DD).");
    }

    // Conservative pre-transmission minimization guard: never mutate silently,
    // never transmit suspicious content, and never log matched raw values.
    try {
      assertMinimizedExternalText("provision", provision);
      assertMinimizedExternalText("claim", claim);
      if (supportingExcerpt != null) assertMinimizedExternalText("supportingExcerpt", supportingExcerpt);
    } catch (error) {
      if (error instanceof SensitiveDataError) {
        blockedPrechecks.push({
          sourceId: source.id,
          capability,
          field: error.field,
          categories: [...error.categories],
          blockedAt: new Date().toISOString(),
        });
      }
      throw error;
    }

    return { ...document, provision, claim, applicableOn, ...(supportingExcerpt == null ? {} : { supportingExcerpt }) };
  }

  return {
    async run(capability, sourceId, citation) {
      const source = registry.get(sourceId);
      if (!capabilities.has(capability) || !source) throw new Error("Informe uma capacidade prevista e uma fonte registrada.");
      const request = query(capability, source, citation);
      const options = tools.get(capability) ?? [];
      let partial = null;
      for (const tool of options) {
        if (overBudget || calls >= maxCalls || tool.maxMicroUsd > maxMicroUsd - reserved) continue;
        calls++;
        reserved += tool.maxMicroUsd;
        const record = { provider: tool.provider, tool: tool.id, sourceId, capability,
          maxMicroUsd: tool.maxMicroUsd, estimatedMicroUsd: tool.estimatedMicroUsd ?? null,
          actualMicroUsd: null, requestedAt: new Date().toISOString() };
        try {
          const result = await tool.run({ ...request });
          if (validCost(result?.actualMicroUsd)) {
            record.actualMicroUsd = result.actualMicroUsd;
            if (record.actualMicroUsd > record.maxMicroUsd) overBudget = true;
          }
          if (!states.has(result?.status)) throw new Error("Estado de pesquisa inválido.");
          const urls = (result.urls ?? []).map((url) => officialUrl(url).href);
          if (capability !== "search" && result.status !== "unavailable") {
            if (!urls.length || urls.some((url) => !isRegisteredDocument(source, url))) throw new Error("Identidade documental divergente.");
          }
          let status = result.status;
          let evidenceId = result.evidenceId ?? null;
          let provenanceMeta = null;
          if (capability === "verifyCitation" && status !== "unavailable") {
            const { evidence, receipt } = result;
            try {
              const matchingReviews = reviews.filter((review) => review.applicableOn === request.applicableOn);
              if (status !== "ok" || evidence?.source_id !== sourceId || evidence.claim !== request.claim
                || evidence.provision !== request.provision || !urls.includes(evidence.source_url)
                || validateEvidence(evidence, [receipt].filter(Boolean), matchingReviews) !== "verified") {
                throw new Error("Citação sem verificação material para os dados solicitados.");
              }
              evidenceId = evidence.retrieval_id;
              const matchedReview = matchingReviews.find((row) => row.claim === evidence.claim
                && row.provision === evidence.provision && row.sourceId === sourceId
                && row.retrievalId === receipt.id && row.reviewer === evidence.reviewed_by);
              provenanceMeta = {
                retrievalId: receipt.id,
                providerId: receipt.providerId ?? tool.provider,
                documentHash: typeof receipt.documentHash === "string" ? receipt.documentHash : null,
                retrievedAt: receipt.accessedAt,
                reviewerId: matchedReview?.reviewer ?? evidence.reviewed_by,
                reviewedAt: typeof matchedReview?.reviewedAt === "string" ? matchedReview.reviewedAt : null,
                reviewVersion: typeof matchedReview?.reviewVersion === "string" ? matchedReview.reviewVersion : null,
                applicableOn: request.applicableOn,
              };
            } catch {
              status = "partially_verified";
              evidenceId = null;
              provenanceMeta = null;
            }
          }
          audit.push({ ...record, status, urls, ...(provenanceMeta ? { evidenceProvenance: provenanceMeta } : {}) });
          if (status === "ok" || (status === "partially_verified" && capability !== "verifyCitation")) return { status, urls, evidenceId };
          if (status === "partially_verified") partial ??= { status, urls, evidenceId };
        } catch {
          audit.push({ ...record, status: "unavailable", urls: [] });
        }
      }
      return partial ?? { status: "unavailable", urls: source.sources.map(({ url }) => url), evidenceId: null };
    },
    report() {
      return {
        calls,
        reservedMicroUsd: reserved,
        overBudget,
        estimatedMicroUsd: audit.reduce((total, row) => total + (row.estimatedMicroUsd ?? 0), 0),
        callsWithEstimate: audit.filter((row) => row.estimatedMicroUsd !== null).length,
        actualMicroUsd: audit.reduce((total, row) => total + (row.actualMicroUsd ?? 0), 0),
        callsWithActual: audit.filter((row) => row.actualMicroUsd !== null).length,
        blockedPrechecks: structuredClone(blockedPrechecks),
        trustBoundary: RESEARCH_TRUST_BOUNDARY,
        observations: structuredClone(audit),
      };
    },
  };
}
