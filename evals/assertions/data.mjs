import { readdirSync } from "node:fs";
import { readJson, schema } from "../../scripts/lib/schemas.mjs";
import { registry } from "../../scripts/lib/legal-sources.mjs";

export const cases = schema("eval-dataset")(readdirSync(new URL("../datasets/", import.meta.url))
  .filter((file) => file.endsWith(".json"))
  .flatMap((file) => readJson(new URL(`../datasets/${file}`, import.meta.url)))
  .sort((a, b) => a.number - b.number));

export const skillIds = readdirSync(new URL("../../skills/", import.meta.url), { withFileTypes: true })
  .filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();

const seen = new Set();
for (const [index, scenario] of cases.entries()) {
  if (seen.has(scenario.id) || scenario.number !== index + 1) throw new Error(`Identificador/número duplicado ou fora de sequência: ${scenario.id}`);
  seen.add(scenario.id);
  if (scenario.skill !== null && !skillIds.includes(scenario.skill)) throw new Error(`Skill desconhecida: ${scenario.skill}`);
  for (const id of scenario.expected.required_sources) {
    if (!registry.has(id)) throw new Error(`Fonte desconhecida em ${scenario.id}: ${id}`);
  }
}
