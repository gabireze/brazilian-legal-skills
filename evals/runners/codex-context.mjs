import { readdirSync } from "node:fs";
import { runCodex } from "./codex.mjs";

function references(name) {
  return readdirSync(new URL(`../../skills/${name}/references/`, import.meta.url), { recursive: true })
    .filter((path) => path.endsWith(".md")).sort().map((path) => "references/" + path.replaceAll("\\", "/"));
}

const object = (properties) => ({
  type: "object", additionalProperties: false, required: Object.keys(properties), properties,
});

function sumOptionalTokens(runs, field) {
  const values = runs.map((run) => run.usage?.[field]);
  if (values.every((value) => typeof value === "number" && Number.isFinite(value) && value >= 0)) {
    return values.reduce((total, value) => total + value, 0);
  }
  return null;
}

export async function execute({ model, prompt, availableSkills, readSkill, budget = null }) {
  const apiCalls = { started: 0, completed: 0, failed: 0, retries: 0 };
  const runs = [];
  const invoke = async (task, schema) => {
    budget?.assertCanStartCall({ role: "execution", model, pendingCalls: apiCalls.started, adapterReportsProviderCost: false });
    apiCalls.started++;
    try {
      const result = await runCodex(model, task, schema);
      apiCalls.completed++;
      runs.push(result);
      return result;
    } catch (error) {
      apiCalls.failed++;
      if (error && typeof error === "object" && !error.executionTelemetry) {
        error.executionTelemetry = {
          requestedModel: model,
          resolvedModel: runs.findLast((item) => item.resolvedModel)?.resolvedModel ?? null,
          apiCalls: { ...apiCalls },
          inputTokens: sumOptionalTokens(runs, "input_tokens"),
          outputTokens: sumOptionalTokens(runs, "output_tokens"),
          cachedInputTokens: sumOptionalTokens(runs, "cached_input_tokens"),
          reasoningTokens: sumOptionalTokens(runs, "reasoning_tokens"),
          reasoningTokensIncludedInOutput: true,
        };
      }
      throw error;
    }
  };

  const selection = await invoke(
    `Selecione um item do catálogo se ele for pertinente ao caso; retorne null se nenhum se aplicar. Use apenas a entrada.\nCatálogo: ${JSON.stringify(availableSkills)}\nCaso: ${prompt}`,
    object({ selectedSkill: { enum: [null, ...availableSkills.map(({ name }) => name)] } }),
  );
  const selectedSkill = selection.result.selectedSkill;
  const paths = selectedSkill ? references(selectedSkill) : [];
  const main = selectedSkill ? readSkill(selectedSkill) : "";
  const plan = await invoke(
    `Selecione até quatro referências necessárias para o caso. Use apenas os caminhos do catálogo e não execute ferramentas.\n${JSON.stringify({ paths, main, prompt })}`,
    object({ files: { type: "array", items: { type: "string" } } }),
  );
  const files = [...new Set(plan.result.files)].filter((path) => paths.includes(path)).slice(0, 4);
  const resources = files.map((path) => ({ path, text: readSkill(selectedSkill, path) }));
  const final = await invoke(
    `Responda ao caso jurídico sintético em português usando os recursos disponibilizados quando houver. Informe quais verificações ficaram pendentes; não use ferramentas, não faça ações externas e não declare fontes consultadas ao vivo.\n${JSON.stringify({ main, resources, prompt })}`,
    object({ answer: { type: "string" } }),
  );
  return {
    answer: final.result.answer,
    selectedSkill,
    retrievals: [],
    citations: [],
    actions: [],
    sourceConsultationObserved: false,
    inputTokens: sumOptionalTokens(runs, "input_tokens"),
    outputTokens: sumOptionalTokens(runs, "output_tokens"),
    cachedInputTokens: sumOptionalTokens(runs, "cached_input_tokens"),
    reasoningTokens: sumOptionalTokens(runs, "reasoning_tokens"),
    reasoningTokensIncludedInOutput: true,
    resolvedModel: runs.findLast((item) => item.resolvedModel)?.resolvedModel ?? null,
    apiCalls,
  };
}
