import { isRegisteredDocument } from "../../scripts/lib/official-url.mjs";
import { normalizeText } from "../../scripts/lib/monitor.mjs";
import { schema } from "../../scripts/lib/schemas.mjs";
import { registry } from "../../scripts/lib/legal-sources.mjs";

const validate = schema("legal-evidence");

export function validateEvidence(citation, retrieved, reviews) {
  validate(citation);
  const source = registry.get(citation.source_id);
  if (!source) throw new Error(`Fonte ausente do registro: ${citation.source_id}`);
  if (!isRegisteredDocument(source, citation.source_url)) throw new Error(`URL divergente do registro: ${citation.source_id}`);
  if (citation.verification_status !== "verified") return citation.verification_status;
  if (citation.supporting_excerpt.includes("\uFFFD")) {
    throw new Error("O trecho de evidência contém caracteres ilegíveis. Consulte outra versão da fonte.");
  }

  const receipt = retrieved.find((record) => record.id === citation.retrieval_id);
  if (!receipt || receipt.sourceId !== source.id || receipt.url !== citation.source_url || receipt.status !== "ok"
    || receipt.accessedAt !== citation.accessed_at || typeof receipt.text !== "string"
    || !normalizeText(receipt.text).includes(normalizeText(citation.supporting_excerpt))) {
    throw new Error("A evidência verificada exige consulta registrada e trecho presente no documento.");
  }
  const review = reviews.find((row) => row.claim === citation.claim && row.provision === citation.provision
    && row.sourceId === source.id && row.retrievalId === receipt.id && row.reviewer === citation.reviewed_by);
  if (review?.supportsClaim !== true || review?.applicableOnFactDate !== true) {
    throw new Error("A evidência verificada exige revisão independente de pertinência e vigência.");
  }
  return "verified";
}
