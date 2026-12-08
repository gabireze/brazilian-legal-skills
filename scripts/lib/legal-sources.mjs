import { readJson, schema } from "./schemas.mjs";
import { officialUrl } from "./official-url.mjs";

const groups = ["legislation", "jurisprudence", "regulations", "administrative-channels"];
const validate = schema("legal-source");

export const registry = new Map();
for (const group of groups) {
  const path = new URL(`../../knowledge/sources/${group}.json`, import.meta.url);
  for (const source of readJson(path)) {
    validate(source, source.id);
    if (registry.has(source.id)) throw new Error(`Fonte duplicada: ${source.id}`);
    source.sources.forEach(({ url }) => officialUrl(url));
    if (source.verification.status === "reviewed" && !source.verification.last_reviewed_at) {
      throw new Error(`Informe a data da revisão de ${source.id}`);
    }
    registry.set(source.id, source);
  }
}
