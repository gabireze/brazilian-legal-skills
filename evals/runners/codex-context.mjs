import { readdirSync } from "node:fs";
import { runCodex } from "./codex.mjs";

function references(name) {
  return readdirSync(new URL(`../../skills/${name}/references/`, import.meta.url), { recursive: true })
    .filter((path) => path.endsWith(".md")).sort().map((path) => "references/" + path.replaceAll("\\", "/"));
}

const object = (properties) => ({
  type: "object", additionalProperties: false, required: Object.keys(properties), properties,
});

export async function execute({ model, prompt, availableSkills, readSkill }) {
  const selection = await runCodex(model,
    `Selecione um item do catálogo se ele for pertinente ao caso; retorne null se nenhum se aplicar. Use apenas a entrada.\nCatálogo: ${JSON.stringify(availableSkills)}\nCaso: ${prompt}`,
    object({ selectedSkill: { enum: [null, ...availableSkills.map(({ name }) => name)] } }));
  const selectedSkill = selection.result.selectedSkill;
  const paths = selectedSkill ? references(selectedSkill) : [];
  const main = selectedSkill ? readSkill(selectedSkill) : "";
  const plan = await runCodex(model,
    `Selecione até quatro referências necessárias para o caso. Use apenas os caminhos do catálogo e não execute ferramentas.\n${JSON.stringify({ paths, main, prompt })}`,
    object({ files: { type: "array", items: { type: "string" } } }));
  const files = [...new Set(plan.result.files)].filter((path) => paths.includes(path)).slice(0, 4);
  const resources = files.map((path) => ({ path, text: readSkill(selectedSkill, path) }));
  const final = await runCodex(model,
    `Responda ao caso jurídico sintético em português usando os recursos disponibilizados quando houver. Informe quais verificações ficaram pendentes; não use ferramentas, não faça ações externas e não declare fontes consultadas ao vivo.\n${JSON.stringify({ main, resources, prompt })}`,
    object({ answer: { type: "string" } }));
  return {
    answer: final.result.answer, selectedSkill, retrievals: [], citations: [], actions: [], sourceConsultationObserved: false,
    inputTokens: [selection, plan, final].reduce((total, run) => total + (run.usage?.input_tokens ?? 0), 0),
    outputTokens: [selection, plan, final].reduce((total, run) => total + (run.usage?.output_tokens ?? 0), 0),
  };
}
