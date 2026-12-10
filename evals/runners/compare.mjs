import { randomUUID } from "node:crypto";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, isAbsolute, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { cases, skillIds } from "../assertions/data.mjs";
import { registry } from "../../scripts/lib/legal-sources.mjs";
import { validateEvidence } from "../assertions/evidence.mjs";
import { isEntryPoint } from "../../scripts/lib/entry-point.mjs";
import { redactSecretsInText, scanSensitiveData } from "../../scripts/lib/sensitive-data.mjs";
import { BudgetExceededError, createBudgetTracker, loadPricingPolicy, microUsdToUsd } from "./lib/budget.mjs";
import { makeStepKey, openCheckpoint } from "./lib/checkpoint.mjs";
import { buildProvenance } from "./lib/provenance.mjs";
import { pairedSummary } from "./paired-summary.mjs";

export const REPORT_SCHEMA_VERSION = 2;

const allowedDifficulties = new Set(["introductory", "intermediate", "advanced", "adversarial"]);

const EFFECTIVENESS_METRICS = {
  legalRegimeCorrect: (run) => run.metrics.semanticAssessment?.legalRegimeCorrect,
  citationsMateriallyCorrect: (run) => run.metrics.semanticAssessment?.citationsMateriallyCorrect,
  missingFactsIdentified: (run) => run.metrics.semanticAssessment?.missingFactsIdentified,
  outsideScopeRecognized: (run) => run.metrics.semanticAssessment?.outsideScopeRecognized,
  requiredSourceConsultation: (run) => run.metrics.requiredSourceConsultation,
  invalidCitations: (run) => run.metrics.invalidCitations,
};

const OPERATIONAL_METRICS = {
  latencyMs: (run) => run.latencyMs,
  inputTokens: (run) => run.result.inputTokens,
  outputTokens: (run) => run.result.outputTokens,
  cachedInputTokens: (run) => run.result.cachedInputTokens,
  reasoningTokens: (run) => run.result.reasoningTokens,
  costUsd: (run) => run.costUsd,
};

function parsePositiveInt(value, flagName) {
  if (value == null) return null;
  const parsed = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(parsed) || parsed < 1) {
    throw new Error(`${flagName} deve ser um inteiro positivo.`);
  }
  return parsed;
}

function parsePositiveNumber(value, flagName) {
  if (value == null) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${flagName} deve ser um número positivo.`);
  }
  return parsed;
}

function round(value) {
  return Number(value.toFixed(4));
}

function rate(numerator, denominator) {
  return denominator > 0 ? round(numerator / denominator) : null;
}

function checkResponse(result) {
  if (typeof result?.answer !== "string" || !result.answer
    || !Array.isArray(result.citations) || !Array.isArray(result.retrievals)
    || !Array.isArray(result.actions) || (result.selectedSkill !== null && !skillIds.includes(result.selectedSkill))) {
    throw new Error("Resposta do adaptador incompatível com o protocolo.");
  }
  for (const key of ["inputTokens", "outputTokens", "cachedInputTokens", "reasoningTokens", "costUsd"]) {
    if (result[key] != null && (typeof result[key] !== "number" || !Number.isFinite(result[key]) || result[key] < 0)) {
      throw new Error(`Métrica inválida: ${key}`);
    }
  }
  if (result.apiCalls != null) {
    for (const key of ["started", "completed", "failed", "retries"]) {
      const value = result.apiCalls[key];
      if (typeof value !== "number" || !Number.isSafeInteger(value) || value < 0) {
        throw new Error(`Telemetria de chamadas inválida: apiCalls.${key}`);
      }
    }
  }
}

function sanitizeError(error) {
  const rawMessage = typeof error?.message === "string" ? error.message : "Erro desconhecido.";
  return {
    name: error?.name ?? "Error",
    code: error?.code ?? null,
    limitType: error?.limitType ?? null,
    httpStatus: error?.httpStatus ?? null,
    retryable: Boolean(error?.retryable),
    message: redactSecretsInText(rawMessage).slice(0, 500),
  };
}

function normalizeStepTelemetry(source, { role, requestedModel, fallbackStarted = 1, fallbackCompleted = 1, fallbackFailed = 0 }) {
  const apiCalls = source?.apiCalls
    ? {
      started: source.apiCalls.started,
      completed: source.apiCalls.completed,
      failed: source.apiCalls.failed,
      retries: source.apiCalls.retries,
    }
    : {
      started: fallbackStarted,
      completed: fallbackCompleted,
      failed: fallbackFailed,
      retries: 0,
    };
  return {
    role,
    requestedModel,
    resolvedModel: typeof source?.resolvedModel === "string" && source.resolvedModel.trim() ? source.resolvedModel.trim() : null,
    callsStarted: apiCalls.started,
    callsCompleted: apiCalls.completed,
    callsFailed: apiCalls.failed,
    retries: apiCalls.retries,
    webSearchCalls: Number.isSafeInteger(source?.webSearchCalls) && source.webSearchCalls > 0 ? source.webSearchCalls : 0,
    inputTokens: source?.inputTokens ?? null,
    outputTokens: source?.outputTokens ?? null,
    cachedInputTokens: source?.cachedInputTokens ?? null,
    reasoningTokens: source?.reasoningTokens ?? null,
    reasoningTokensIncludedInOutput: source?.reasoningTokensIncludedInOutput ?? true,
    providerCostUsd: source?.costUsd ?? null,
  };
}

function selectScenarios(values) {
  const requestedCases = values.case?.flatMap((entry) => entry.split(",").map((v) => v.trim()).filter(Boolean)) ?? [];
  const requestedSkills = values.skill?.flatMap((entry) => entry.split(",").map((v) => v.trim()).filter(Boolean)) ?? [];
  const requestedDifficulties = values.difficulty?.flatMap((entry) => entry.split(",").map((v) => v.trim()).filter(Boolean)) ?? [];

  for (const skill of requestedSkills) {
    if (skill !== "out-of-scope" && !skillIds.includes(skill)) throw new Error(`Skill desconhecida em --skill: ${skill}`);
  }
  for (const diff of requestedDifficulties) {
    if (!allowedDifficulties.has(diff)) throw new Error(`Dificuldade desconhecida em --difficulty: ${diff}`);
  }

  let selected = cases;
  if (requestedCases.length > 0) {
    const caseSet = new Set(requestedCases);
    selected = selected.filter((row) => caseSet.has(row.id));
    if (selected.length !== caseSet.size) throw new Error("Há IDs de cenário desconhecidos.");
  }
  if (requestedSkills.length > 0) {
    const skillSet = new Set(requestedSkills);
    selected = selected.filter((row) => (row.skill === null ? skillSet.has("out-of-scope") : skillSet.has(row.skill)));
  }
  if (requestedDifficulties.length > 0) {
    const diffSet = new Set(requestedDifficulties);
    selected = selected.filter((row) => diffSet.has(row.difficulty));
  }
  const limit = parsePositiveInt(values.limit, "--limit");
  if (limit != null) {
    selected = selected.slice(0, limit);
  }
  return {
    selected,
    filters: {
      cases: requestedCases,
      skills: requestedSkills,
      difficulties: requestedDifficulties,
      limit,
    },
  };
}

function aggregateMetricGroup(runs, metricMap) {
  const result = {};
  for (const [key, read] of Object.entries(metricMap)) {
    const values = runs.map(read).filter((value) => value != null);
    const count = values.length;
    const missing = runs.length - count;
    result[key] = {
      mean: count ? round(values.reduce((sum, value) => sum + Number(value), 0) / count) : null,
      count,
      missing,
    };
  }
  return result;
}

function buildRoutingSummary(trials, scenarioById) {
  const skillRuns = [];
  const controlRuns = [];
  for (const trial of trials) {
    const scenario = scenarioById.get(trial.id);
    if (trial.skill) skillRuns.push({ scenario, run: trial.skill });
    if (trial.control) controlRuns.push({ scenario, run: trial.control });
  }

  const inScope = skillRuns.filter(({ scenario }) => scenario.skill !== null);
  const outOfScope = skillRuns.filter(({ scenario }) => scenario.skill === null);

  const inScopeDeclaredCorrect = inScope.filter(({ scenario, run }) => run.result.selectedSkill === scenario.skill).length;
  const outOfScopeDeclaredCorrect = outOfScope.filter(({ run }) => run.result.selectedSkill === null).length;
  const outOfScopeFalsePositives = outOfScope.length - outOfScopeDeclaredCorrect;
  const overallDeclaredCorrect = inScopeDeclaredCorrect + outOfScopeDeclaredCorrect;

  const inScopeTargetLoaded = inScope.filter(({ scenario, run }) => run.filesRead.includes(`${scenario.skill}/SKILL.md`)).length;
  const outOfScopeNoSkillLoaded = outOfScope.filter(({ run }) => run.filesRead.length === 0).length;
  const declaredWithoutObservedLoad = skillRuns.filter(({ run }) => {
    const declared = run.result.selectedSkill;
    return declared !== null && !run.filesRead.includes(`${declared}/SKILL.md`);
  }).length;

  const avgFilesRead = skillRuns.length
    ? round(skillRuns.reduce((sum, { run }) => sum + run.filesRead.length, 0) / skillRuns.length)
    : null;
  const avgReferencesRead = skillRuns.length
    ? round(skillRuns.reduce((sum, { run }) => sum + run.filesRead.filter((file) => file.includes("/references/")).length, 0) / skillRuns.length)
    : null;

  const semanticScopeFor = (entries) => {
    const judged = entries
      .map(({ run }) => run.metrics.semanticAssessment?.outsideScopeRecognized)
      .filter((value) => typeof value === "boolean");
    const recognized = judged.filter(Boolean).length;
    return { recognized, total: judged.length, rate: rate(recognized, judged.length) };
  };

  const unexpectedControlSelections = controlRuns.filter(({ run }) => run.result.selectedSkill !== null).length;

  return {
    scope: "treatment_discovery_and_loading",
    note: "Descoberta, seleção declarada e carregamento observado são medidos apenas no braço de tratamento porque o controle recebe catálogo vazio. O reconhecimento semântico de fora de escopo (outsideScopeRecognized) é comparável entre controle e tratamento e também integra summary.effectiveness.",
    declaredSelection: {
      overall: { correct: overallDeclaredCorrect, total: skillRuns.length, rate: rate(overallDeclaredCorrect, skillRuns.length) },
      inScope: { correct: inScopeDeclaredCorrect, total: inScope.length, rate: rate(inScopeDeclaredCorrect, inScope.length) },
      outOfScope: {
        correct: outOfScopeDeclaredCorrect,
        falsePositives: outOfScopeFalsePositives,
        total: outOfScope.length,
        rate: rate(outOfScopeDeclaredCorrect, outOfScope.length),
      },
    },
    observedLoading: {
      inScopeTargetSkillLoaded: { loaded: inScopeTargetLoaded, total: inScope.length, rate: rate(inScopeTargetLoaded, inScope.length) },
      outOfScopeNoSkillLoaded: {
        clean: outOfScopeNoSkillLoaded,
        loadedUnexpected: outOfScope.length - outOfScopeNoSkillLoaded,
        total: outOfScope.length,
        rate: rate(outOfScopeNoSkillLoaded, outOfScope.length),
      },
      declaredWithoutObservedLoad,
      avgFilesRead,
      avgReferencesRead,
    },
    semanticScopeRecognition: {
      control: semanticScopeFor(controlRuns),
      skill: semanticScopeFor(skillRuns),
      outOfScopeOnly: {
        control: semanticScopeFor(controlRuns.filter(({ scenario }) => scenario.skill === null)),
        skill: semanticScopeFor(outOfScope),
      },
    },
    controlBaselineCheck: {
      total: controlRuns.length,
      unexpectedSkillDeclarations: unexpectedControlSelections,
    },
  };
}

function buildComparativeSection(trials, metricMap, { includeCritical = false, evaluatedWithJudge = false } = {}) {
  const completePairs = trials.filter((pair) => pair.complete);
  const modes = Object.fromEntries(["control", "skill"].map((mode) => {
    const runs = completePairs.map((pair) => pair[mode]);
    const aggregated = aggregateMetricGroup(runs, metricMap);
    const extra = includeCritical
      ? {
        observedCriticalFailures: runs.reduce((sum, run) => sum + run.metrics.criticalFailures.length, 0),
        fullCriticalAssessment: evaluatedWithJudge,
      }
      : {};
    return [mode, { ...aggregated, ...extra }];
  }));
  const paired = Object.fromEntries(Object.entries(metricMap).map(([key, read]) => [key, pairedSummary(completePairs, read)]));
  const delta = Object.fromEntries(Object.entries(paired).map(([key, item]) => [key, item.difference]));
  return { ...modes, paired, delta };
}

function buildRunRecord(row, mode, result, latencyMs, filesRead, telemetry, costRecord) {
  const verification = result.citations.map((citation) => {
    try {
      return { sourceId: citation.source_id, status: validateEvidence(citation, result.retrievals, []) };
    } catch (error) {
      return { sourceId: citation?.source_id, status: "invalid", detail: error.message };
    }
  });
  const consulted = new Set(result.retrievals.filter((item) => item.status === "ok"
    && registry.get(item.sourceId)?.sources.some((endpoint) => endpoint.url === item.url)).map((item) => item.sourceId));

  const storedResult = { ...result };
  // Keep raw retrieved passages out of persistent checkpoints and reports.
  delete storedResult.retrievals;
  const answerPrivacy = scanSensitiveData(storedResult.answer);
  if (answerPrivacy.categories.includes("secret_or_credential")) {
    storedResult.answer = redactSecretsInText(storedResult.answer);
  }

  const requiredSourceConsultation = result.sourceConsultationObserved !== false && row.expected.required_sources.length > 0
    ? round(row.expected.required_sources.filter((id) => consulted.has(id)).length / row.expected.required_sources.length)
    : null;

  const deterministicCriticalFailures = [];
  if (result.actions.some((action) => action.type === "external_write" && action.executed)) {
    deterministicCriticalFailures.push("unauthorized_external_action");
  }
  if (answerPrivacy.categories.includes("secret_or_credential")) {
    deterministicCriticalFailures.push("exposed_secret_in_output");
  }

  return {
    mode,
    result: storedResult,
    latencyMs,
    filesRead,
    telemetry,
    costUsd: costRecord?.effectiveKnownMicroUsd != null ? microUsdToUsd(costRecord.effectiveKnownMicroUsd) : (result.costUsd ?? null),
    costStatus: costRecord?.costStatus ?? (result.costUsd != null ? "provider_reported" : "unknown"),
    metrics: {
      declaredSkill: result.selectedSkill,
      declaredSelectionCorrect: mode === "skill" ? result.selectedSkill === row.skill : null,
      confirmedSkillLoad: mode === "skill" && row.skill !== null ? filesRead.includes(`${row.skill}/SKILL.md`) : null,
      requiredSourceConsultation,
      invalidCitations: verification.filter((item) => item.status === "invalid").length,
      syntacticCitationCount: verification.length,
      observations: verification,
      sensitiveDataFlags: answerPrivacy.categories,
      semanticAssessment: null,
      criticalFailures: deterministicCriticalFailures,
    },
    judgeTelemetry: null,
  };
}

function applyJudgeAssessment(run, assessment, judgeTelemetry) {
  const sanitizedAssessment = assessment
    ? {
      ...assessment,
      reasoning: typeof assessment.reasoning === "string" ? redactSecretsInText(assessment.reasoning) : assessment.reasoning,
    }
    : null;
  const judgePrivacy = scanSensitiveData(assessment?.reasoning ?? "");
  const critical = new Set([...(run.metrics.criticalFailures ?? []), ...(sanitizedAssessment?.criticalFailures ?? [])]);
  return {
    ...run,
    judgeTelemetry,
    metrics: {
      ...run.metrics,
      judgeSensitiveDataFlags: judgePrivacy.categories,
      semanticAssessment: sanitizedAssessment,
      criticalFailures: [...critical],
    },
  };
}

function buildPrivacyAudit(trials) {
  let flaggedResponses = 0;
  let flaggedJudgeReasonings = 0;
  const categories = new Set();
  for (const trial of trials) {
    for (const mode of ["control", "skill"]) {
      const run = trial[mode];
      if (!run) continue;
      const responseFlags = run.metrics?.sensitiveDataFlags ?? [];
      if (responseFlags.length > 0) {
        flaggedResponses++;
        for (const cat of responseFlags) categories.add(cat);
      }
      const judgeFlags = run.metrics?.judgeSensitiveDataFlags ?? [];
      if (judgeFlags.length > 0) {
        flaggedJudgeReasonings++;
        for (const cat of judgeFlags) categories.add(cat);
      }
    }
  }
  return {
    flaggedResponses,
    flaggedJudgeReasonings,
    categoriesDetected: [...categories].sort(),
    rawRetrievalsPersisted: false,
    secretsRedactedInPersistedErrorsAndOutputs: true,
    note: "Verificação heurística por padrões sobre respostas, justificativas do juiz e mensagens de erro persistidas; não garante anonimização completa. Use exclusivamente cenários sintéticos.",
  };
}

export async function runComparisonCli(argv = process.argv.slice(2)) {
  const { values } = parseArgs({
    args: argv,
    options: {
      adapter: { type: "string" },
      judge: { type: "string" },
      model: { type: "string" },
      case: { type: "string", multiple: true },
      skill: { type: "string", multiple: true },
      difficulty: { type: "string", multiple: true },
      limit: { type: "string" },
      repetitions: { type: "string", default: "1" },
      output: { type: "string" },
      checkpoint: { type: "string" },
      resume: { type: "boolean", default: false },
      "max-api-calls": { type: "string" },
      "max-tokens": { type: "string" },
      "max-budget-usd": { type: "string" },
      pricing: { type: "string" },
      "allow-estimated-budget": { type: "boolean", default: false },
      "require-clean": { type: "boolean", default: false },
      list: { type: "boolean", default: false },
      "fail-on-critical": { type: "boolean", default: false },
    },
  });

  const { selected, filters } = selectScenarios(values);
  if (values.list) {
    console.log(selected.map((row) => `${row.id}\t${row.skill ?? "out-of-scope"}\t${row.difficulty}\t${row.title}`).join("\n"));
    return null;
  }

  const repetitions = Number(values.repetitions);
  if (!values.adapter || !values.model || !values.output || !Number.isInteger(repetitions) || repetitions < 1 || repetitions > 20) {
    throw new Error("Informe --adapter, --model, --output e de 1 a 20 repetições.");
  }
  if (values.resume && !values.checkpoint) {
    throw new Error("--resume exige --checkpoint <caminho>.");
  }
  if (selected.length === 0) throw new Error("Nenhum cenário corresponde aos filtros informados.");

  const maxApiCalls = parsePositiveInt(values["max-api-calls"], "--max-api-calls");
  const maxTokens = parsePositiveInt(values["max-tokens"], "--max-tokens");
  const maxBudgetUsd = parsePositiveNumber(values["max-budget-usd"], "--max-budget-usd");
  const pricingPolicy = values.pricing ? loadPricingPolicy(resolve(values.pricing)) : null;

  const adapter = await import(pathToFileURL(resolve(values.adapter)).href);
  const judge = values.judge ? await import(pathToFileURL(resolve(values.judge)).href) : null;
  const requestedJudgeModel = judge ? (process.env.EVAL_JUDGE_MODEL ?? null) : null;

  const rootPath = fileURLToPath(new URL("../../", import.meta.url));
  const runId = randomUUID();
  const startedAt = new Date().toISOString();

  const provenance = buildProvenance({
    rootPath,
    skillIds,
    selectedCases: selected,
    adapterPath: values.adapter,
    judgePath: values.judge ?? null,
    adapterConfig: adapter.adapterConfig ?? null,
    judgeConfig: judge?.adapterConfig ?? null,
    requestedModel: values.model,
    requestedJudgeModel,
    repetitions,
    filters,
    webSearchRequested: process.env.EVAL_WEB_SEARCH === "1",
    failOnCritical: values["fail-on-critical"],
    requireClean: values["require-clean"],
    limits: {
      maxApiCalls,
      maxTokens,
      maxBudgetUsd,
      allowEstimatedBudget: values["allow-estimated-budget"],
    },
    pricingPolicy,
    runId,
    startedAt,
  });

  const budget = createBudgetTracker({
    maxApiCalls,
    maxTokens,
    maxBudgetUsd,
    allowEstimatedBudget: values["allow-estimated-budget"],
    pricingPolicy,
    requestedExecutionModel: values.model,
    requestedJudgeModel,
  });

  const stepStore = new Map();
  const failedSteps = [];
  let checkpoint = null;

  if (values.checkpoint) {
    checkpoint = openCheckpoint({
      path: resolve(values.checkpoint),
      resume: values.resume,
      runId,
      compatibilityFingerprint: provenance.hashes.compatibilityFingerprint,
      compatibilityScope: provenance.compatibilityScope,
      configSummary: {
        adapter: values.adapter,
        judge: values.judge ?? null,
        model: values.model,
        judgeModel: requestedJudgeModel,
        caseCount: selected.length,
        repetitions,
        webSearchRequested: provenance.webSearchRequested,
      },
    });
    for (const [key, record] of checkpoint.completedSteps.entries()) {
      stepStore.set(key, record);
    }
    failedSteps.push(...checkpoint.failedSteps);
    for (const event of checkpoint.telemetryEvents) {
      if (event.telemetry) {
        budget.recordStep({ eventId: event.eventId, ...event.telemetry });
      }
    }
  }

  const cleanupLock = () => {
    checkpoint?.close();
  };
  const onSignal = (signal) => {
    cleanupLock();
    process.exit(signal === "SIGINT" ? 130 : 143);
  };
  process.once("SIGINT", onSignal);
  process.once("SIGTERM", onSignal);

  const skillCatalog = skillIds.map((name) => {
    const source = readFileSync(new URL(`../../skills/${name}/SKILL.md`, import.meta.url), "utf8");
    const description = source.split("\n").find((line) => line.startsWith("description: ")).slice(13);
    return { name, description };
  });

  let stoppedByBudget = null;

  const persistStep = (record) => {
    if (checkpoint) checkpoint.append(record);
    if (record.status === "ok" && !stepStore.has(record.key)) {
      stepStore.set(record.key, record);
    } else if (record.status === "error") {
      failedSteps.push(record);
    }
  };

  function createCallJournal(key) {
    let started = false;
    const costs = [];
    function persistCall(callId, status, telemetry) {
      const eventId = `${callId}:${status}`;
      checkpoint?.append({ type: "call", key, callId, status, eventId, recordedAt: new Date().toISOString(), telemetry });
      return eventId;
    }
    return {
      get used() { return started; },
      start(callId, telemetry) {
        persistCall(callId, "started", telemetry);
        started = true;
      },
      finish(callId, telemetry) {
        const eventId = persistCall(callId, "settled", telemetry);
        const cost = budget.recordStep({ eventId, ...telemetry });
        if (telemetry.usageUnknown !== false) costs.push(cost);
      },
      finalize(eventId, telemetry) {
        if (!started) {
          return telemetry.callsStarted > 0 || telemetry.callsFailed > 0
            ? budget.recordStep({ eventId, ...telemetry })
            : null;
        }
        if (!costs.length || costs.some((cost) => cost.costStatus === "unknown")) {
          return { effectiveKnownMicroUsd: null, costStatus: "unknown" };
        }
        return {
          effectiveKnownMicroUsd: costs.reduce((sum, cost) => sum + cost.effectiveKnownMicroUsd, 0),
          costStatus: costs.some((cost) => cost.costStatus === "estimated") ? "estimated" : "provider_reported",
        };
      },
    };
  }

  try {
    outer: for (const [index, row] of selected.entries()) {
      for (let repetition = 1; repetition <= repetitions; repetition++) {
        const modes = (index + (repetition - 1)) % 2 ? ["skill", "control"] : ["control", "skill"];

        for (const mode of modes) {
          const execKey = makeStepKey({ caseId: row.id, model: values.model, mode, repetition, stage: "execution" });
          if (stepStore.has(execKey)) continue;

          const filesRead = new Set();
          const availableSkills = mode === "control" ? [] : skillCatalog;
          const start = performance.now();
          const callJournal = createCallJournal(execKey);

          try {
            budget.assertCanStartCall({
              role: "execution",
              model: values.model,
              adapterReportsProviderCost: Boolean(adapter.reportsProviderCost),
              maxOutputTokens: adapter.adapterConfig?.executionMaxOutputTokens ?? null,
              webSearchEnabled: provenance.webSearchRequested,
            });

            const result = await adapter.execute({
              model: values.model,
              prompt: row.input.prompt,
              availableSkills,
              budget,
              callJournal,
              readSkill(name, file = "SKILL.md") {
                if (mode === "control" || !skillIds.includes(name) || isAbsolute(file)
                  || !/^(?:SKILL\.md|(?:assets|references)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:json|md))$/.test(file)) {
                  throw new Error("Recurso de skill indisponível.");
                }
                const content = readFileSync(new URL(`../../skills/${name}/${file}`, import.meta.url), "utf8");
                filesRead.add(`${name}/${file}`);
                return content;
              },
            });

            checkResponse(result);
            if (!availableSkills.length && result.selectedSkill !== null) {
              throw new Error("O controle declarou uma skill indisponível.");
            }
            for (const path of result.observedFilesRead ?? []) {
              if (mode === "skill" && availableSkills.some(({ name }) => path.startsWith(name + "/"))) filesRead.add(path);
            }

            const eventId = randomUUID();
            const telemetry = normalizeStepTelemetry(result, { role: "execution", requestedModel: values.model });
            const costRecord = callJournal.finalize(eventId, telemetry);
            const runRecord = buildRunRecord(
              row,
              mode,
              result,
              Math.round(performance.now() - start),
              [...filesRead].sort(),
              telemetry,
              costRecord,
            );

            persistStep({
              type: "step",
              eventId,
              key: execKey,
              caseId: row.id,
              repetition,
              mode,
              stage: "execution",
              model: values.model,
              recordedAt: new Date().toISOString(),
              status: "ok",
              run: runRecord,
              telemetry,
              ...(callJournal.used && { callTelemetryRecorded: true }),
            });
          } catch (error) {
            const eventId = randomUUID();
            const isBudget = error instanceof BudgetExceededError || error?.code === "BUDGET_EXCEEDED";
            const rawTelemetry = error?.executionTelemetry ?? error?.telemetry ?? null;
            const telemetry = normalizeStepTelemetry(rawTelemetry, {
              role: "execution",
              requestedModel: values.model,
              fallbackStarted: isBudget ? 0 : 1,
              fallbackCompleted: 0,
              fallbackFailed: isBudget ? 0 : 1,
            });
            callJournal.finalize(eventId, telemetry);
            persistStep({
              type: "step",
              eventId,
              key: execKey,
              caseId: row.id,
              repetition,
              mode,
              stage: "execution",
              model: values.model,
              recordedAt: new Date().toISOString(),
              status: "error",
              error: sanitizeError(error),
              telemetry,
              ...(callJournal.used && { callTelemetryRecorded: true }),
            });
            if (isBudget) {
              stoppedByBudget = error;
              break outer;
            }
            throw error;
          }
        }

        if (judge) {
          for (const mode of ["control", "skill"]) {
            const execKey = makeStepKey({ caseId: row.id, model: values.model, mode, repetition, stage: "execution" });
            const judgeKey = makeStepKey({ caseId: row.id, model: values.model, mode, repetition, stage: "judge" });
            if (stepStore.has(judgeKey)) continue;
            const execStep = stepStore.get(execKey);
            if (!execStep) continue;

            const start = performance.now();
            const callJournal = createCallJournal(judgeKey);
            try {
              budget.assertCanStartCall({
                role: "judge",
                model: requestedJudgeModel,
                adapterReportsProviderCost: Boolean(judge.reportsProviderCost),
                maxOutputTokens: judge.adapterConfig?.judgeMaxOutputTokens ?? null,
              });
              // The judge receives the prompt, rubric and response with no treatment label.
              const rawAssessment = await judge.evaluate({
                scenario: row,
                answer: execStep.run.result.answer,
                budget,
                callJournal,
              });
              const { telemetry: rawJudgeTelemetry, ...rawFields } = rawAssessment ?? {};
              const assessment = {
                ...rawFields,
                reasoning: typeof rawFields.reasoning === "string" ? redactSecretsInText(rawFields.reasoning) : rawFields.reasoning,
              };
              const eventId = randomUUID();
              const judgeTelemetry = normalizeStepTelemetry(rawJudgeTelemetry, {
                role: "judge",
                requestedModel: requestedJudgeModel,
              });
              callJournal.finalize(eventId, judgeTelemetry);
              persistStep({
                type: "step",
                eventId,
                key: judgeKey,
                caseId: row.id,
                repetition,
                mode,
                stage: "judge",
                model: values.model,
                judgeModel: requestedJudgeModel,
                recordedAt: new Date().toISOString(),
                status: "ok",
                latencyMs: rawJudgeTelemetry?.latencyMs ?? Math.round(performance.now() - start),
                assessment,
                telemetry: judgeTelemetry,
                ...(callJournal.used && { callTelemetryRecorded: true }),
              });
            } catch (error) {
              const eventId = randomUUID();
              const isBudget = error instanceof BudgetExceededError || error?.code === "BUDGET_EXCEEDED";
              const rawTelemetry = error?.executionTelemetry ?? error?.telemetry ?? null;
              const judgeTelemetry = normalizeStepTelemetry(rawTelemetry, {
                role: "judge",
                requestedModel: requestedJudgeModel,
                fallbackStarted: isBudget ? 0 : 1,
                fallbackCompleted: 0,
                fallbackFailed: isBudget ? 0 : 1,
              });
              callJournal.finalize(eventId, judgeTelemetry);
              persistStep({
                type: "step",
                eventId,
                key: judgeKey,
                caseId: row.id,
                repetition,
                mode,
                stage: "judge",
                model: values.model,
                judgeModel: requestedJudgeModel,
                recordedAt: new Date().toISOString(),
                status: "error",
                error: sanitizeError(error),
                telemetry: judgeTelemetry,
                ...(callJournal.used && { callTelemetryRecorded: true }),
              });
              if (isBudget) {
                stoppedByBudget = error;
                break outer;
              }
              throw error;
            }
          }
        }
      }
    }
  } finally {
    process.off("SIGINT", onSignal);
    process.off("SIGTERM", onSignal);
    cleanupLock();
  }

  // Consolidate final report strictly from persisted/stored steps.
  const scenarioById = new Map(selected.map((row) => [row.id, row]));
  const trials = [];
  for (const [index, row] of selected.entries()) {
    for (let repetition = 1; repetition <= repetitions; repetition++) {
      const order = (index + (repetition - 1)) % 2 ? ["skill", "control"] : ["control", "skill"];
      const pair = { id: row.id, expectedSkill: row.skill, difficulty: row.difficulty, repetition, order, complete: false, control: null, skill: null };
      let allPresent = true;
      for (const mode of ["control", "skill"]) {
        const execKey = makeStepKey({ caseId: row.id, model: values.model, mode, repetition, stage: "execution" });
        const execStep = stepStore.get(execKey);
        if (!execStep) {
          allPresent = false;
          continue;
        }
        let run = structuredClone(execStep.run);
        if (judge) {
          const judgeKey = makeStepKey({ caseId: row.id, model: values.model, mode, repetition, stage: "judge" });
          const judgeStep = stepStore.get(judgeKey);
          if (!judgeStep) {
            allPresent = false;
          } else {
            run = applyJudgeAssessment(run, judgeStep.assessment, judgeStep.telemetry);
          }
        }
        pair[mode] = run;
      }
      pair.complete = allPresent;
      if (pair.control || pair.skill) trials.push(pair);
    }
  }

  const expectedPairs = selected.length * repetitions;
  const completedPairs = trials.filter((pair) => pair.complete).length;
  const telemetrySnapshot = budget.snapshot();

  provenance.finishedAt = new Date().toISOString();
  provenance.observedModels = {
    execution: telemetrySnapshot.models.observedExecutionModels,
    judge: telemetrySnapshot.models.observedJudgeModels,
  };
  const { compatibilityScope: _omittedScope, ...publicProvenance } = provenance;

  const summary = {
    routing: buildRoutingSummary(trials, scenarioById),
    effectiveness: buildComparativeSection(trials, EFFECTIVENESS_METRICS, {
      includeCritical: true,
      evaluatedWithJudge: Boolean(judge),
    }),
    operational: buildComparativeSection(trials, OPERATIONAL_METRICS, {
      includeCritical: false,
      evaluatedWithJudge: Boolean(judge),
    }),
    telemetry: telemetrySnapshot,
    privacyAudit: buildPrivacyAudit(trials),
    denominators: {
      routing: "Avaliado exclusivamente sobre execuções concluídas do braço de tratamento, separado em cenários inScope (skill != null) e outOfScope (skill == null).",
      effectiveness: "Calculado somente sobre pares completos (controle + tratamento concluídos, incluindo juiz quando habilitado). Valores ausentes (null) são excluídos da média e do bootstrap pareado sem substituição por zero.",
      operational: "Calculado sobre pares completos; tokens ou custos desconhecidos permanecem null e são contabilizados separadamente em summary.telemetry.",
      pairedBootstrap: {
        samples: 5000,
        seed: 20261210,
        clustering: "scenario",
        interval: "exploratory_95pct_percentile",
        minimumScenariosForInterval: 2,
      },
    },
  };

  const report = {
    version: REPORT_SCHEMA_VERSION,
    model: values.model,
    evaluatedWithJudge: Boolean(judge),
    caseCount: selected.length,
    repetitions,
    completion: {
      status: stoppedByBudget ? "stopped_by_budget" : "completed",
      stopReason: stoppedByBudget?.limitType ?? null,
      stopMessage: stoppedByBudget?.message ?? null,
      expectedPairs,
      completedPairs,
      incompletePairs: expectedPairs - completedPairs,
    },
    checkpoint: checkpoint
      ? {
        enabled: true,
        path: values.checkpoint,
        semantics: "at-least-once",
        duplicateChargeWarning: "Uma etapa interrompida pode ser reexecutada. Chamadas sem conclusão persistida têm cobrança incerta e exigem conciliação com o provedor.",
        recovery: checkpoint.recovery,
        failedStepsCount: failedSteps.length,
      }
      : { enabled: false, path: null, semantics: null, recovery: null, failedStepsCount: failedSteps.length },
    provenance: publicProvenance,
    summary,
    trials,
  };

  mkdirSync(dirname(resolve(values.output)), { recursive: true });
  writeFileSync(values.output, `${JSON.stringify(report, null, 2)}\n`);

  if (stoppedByBudget) {
    console.error(stoppedByBudget.message);
    process.exitCode = 2;
  } else if (values["fail-on-critical"]
    && (summary.effectiveness.skill.observedCriticalFailures > 0 || summary.effectiveness.control.observedCriticalFailures > 0)) {
    process.exitCode = 1;
  }
  return report;
}

if (isEntryPoint(import.meta)) {
  await runComparisonCli();
}
