import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";

const MICRO_PER_USD = 1_000_000;

export class BudgetExceededError extends Error {
  constructor(limitType, message, snapshot = null) {
    super(message);
    this.name = "BudgetExceededError";
    this.code = "BUDGET_EXCEEDED";
    this.limitType = limitType;
    this.snapshot = snapshot;
  }
}

export function canonicalJson(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item === undefined ? null : item)).join(",")}]`;
  const entries = Object.entries(value)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(",")}}`;
}

export function sha256Text(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function sha256Json(value) {
  return sha256Text(canonicalJson(value));
}

function validNonNegativeNumber(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function usdToMicroUsd(usd) {
  if (!validNonNegativeNumber(usd)) return null;
  return Math.round(usd * MICRO_PER_USD);
}

export function microUsdToUsd(microUsd) {
  if (!Number.isSafeInteger(microUsd) || microUsd < 0) return null;
  return Number((microUsd / MICRO_PER_USD).toFixed(6));
}

function validateRate(value, fieldName, label, allowZeroRate) {
  if (!validNonNegativeNumber(value)) {
    throw new Error(`${fieldName} inválido na política de preços para ${label}.`);
  }
  if (value === 0 && allowZeroRate !== true) {
    throw new Error(
      `Tarifa zerada em ${fieldName} para ${label} exige declaração explícita allowZeroRate: true `
      + "(impede tratar modelo pago como gratuito por configuração incompleta).",
    );
  }
}

export function loadPricingPolicy(path) {
  const raw = JSON.parse(readFileSync(path, "utf8"));
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Política de preços inválida: esperado objeto JSON.");
  }
  if (typeof raw.policyId !== "string" || !raw.policyId.trim()) {
    throw new Error("Política de preços deve informar policyId não vazio.");
  }
  if (raw.currency !== "USD") {
    throw new Error("Política de preços deve usar currency: 'USD'.");
  }
  if (!raw.models || typeof raw.models !== "object" || Array.isArray(raw.models)) {
    throw new Error("Política de preços deve informar o mapa models.");
  }
  if (raw.webSearchPerCallUsd != null) {
    validateRate(raw.webSearchPerCallUsd, "webSearchPerCallUsd", raw.policyId, raw.allowZeroWebSearchRate === true);
  }

  const normalizedModels = {};
  for (const [model, rates] of Object.entries(raw.models)) {
    if (!rates || typeof rates !== "object" || Array.isArray(rates)) {
      throw new Error(`Tarifas inválidas na política de preços para o modelo ${model}.`);
    }
    const allowZero = rates.allowZeroRate === true;
    validateRate(rates.inputPer1M, "inputPer1M", model, allowZero);
    validateRate(rates.outputPer1M, "outputPer1M", model, allowZero);
    if (rates.cachedInputPer1M != null) {
      validateRate(rates.cachedInputPer1M, "cachedInputPer1M", model, allowZero);
    }
    if (rates.reasoningPer1M != null) {
      validateRate(rates.reasoningPer1M, "reasoningPer1M", model, allowZero);
    }
    if (rates.webSearchPerCallUsd != null) {
      validateRate(rates.webSearchPerCallUsd, "webSearchPerCallUsd", model, allowZero);
    }
    normalizedModels[model] = {
      inputPer1M: rates.inputPer1M,
      outputPer1M: rates.outputPer1M,
      ...(allowZero ? { allowZeroRate: true } : {}),
      ...(rates.cachedInputPer1M == null ? {} : { cachedInputPer1M: rates.cachedInputPer1M }),
      ...(rates.reasoningPer1M == null ? {} : { reasoningPer1M: rates.reasoningPer1M }),
      ...(rates.webSearchPerCallUsd == null ? {} : { webSearchPerCallUsd: rates.webSearchPerCallUsd }),
    };
  }
  const normalized = {
    policyId: raw.policyId.trim(),
    currency: "USD",
    ...(typeof raw.effectiveDate === "string" ? { effectiveDate: raw.effectiveDate } : {}),
    ...(raw.webSearchPerCallUsd == null ? {} : { webSearchPerCallUsd: raw.webSearchPerCallUsd }),
    ...(raw.allowZeroWebSearchRate === true ? { allowZeroWebSearchRate: true } : {}),
    models: normalizedModels,
  };
  return {
    ...normalized,
    sha256: sha256Json(normalized),
    path,
  };
}

export function resolveModelRates(pricingPolicy, ...models) {
  if (!pricingPolicy?.models) return null;
  for (const model of models) {
    if (typeof model === "string" && Object.hasOwn(pricingPolicy.models, model)) {
      return { model, rates: pricingPolicy.models[model] };
    }
  }
  return null;
}

export function resolveWebSearchRateUsd(pricingPolicy, ...models) {
  const matched = resolveModelRates(pricingPolicy, ...models);
  if (matched?.rates?.webSearchPerCallUsd != null) return matched.rates.webSearchPerCallUsd;
  if (pricingPolicy?.webSearchPerCallUsd != null) return pricingPolicy.webSearchPerCallUsd;
  return null;
}

export function estimateCostMicroUsd(pricingPolicy, {
  requestedModel,
  resolvedModel = null,
  inputTokens = null,
  outputTokens = null,
  cachedInputTokens = null,
  reasoningTokens = null,
  reasoningTokensIncludedInOutput = true,
  webSearchCalls = 0,
}) {
  const matched = resolveModelRates(pricingPolicy, resolvedModel, requestedModel);
  if (!matched) return null;
  if (!validNonNegativeNumber(inputTokens) || !validNonNegativeNumber(outputTokens)) return null;

  const searchCount = Number.isSafeInteger(webSearchCalls) && webSearchCalls > 0 ? webSearchCalls : 0;
  let searchUsd = 0;
  if (searchCount > 0) {
    const searchRate = resolveWebSearchRateUsd(pricingPolicy, resolvedModel, requestedModel);
    if (searchRate == null) return null;
    searchUsd = searchCount * searchRate;
  }

  const { rates } = matched;
  const cached = validNonNegativeNumber(cachedInputTokens) ? Math.min(cachedInputTokens, inputTokens) : 0;
  const uncachedInput = Math.max(0, inputTokens - cached);
  const cachedRate = rates.cachedInputPer1M ?? rates.inputPer1M;

  let outputUsd;
  if (validNonNegativeNumber(reasoningTokens) && reasoningTokens > 0) {
    const reasoningRate = rates.reasoningPer1M ?? rates.outputPer1M;
    if (reasoningTokensIncludedInOutput) {
      const billedReasoning = Math.min(reasoningTokens, outputTokens);
      const nonReasoningOutput = Math.max(0, outputTokens - billedReasoning);
      outputUsd = (nonReasoningOutput * rates.outputPer1M + billedReasoning * reasoningRate) / 1_000_000;
    } else {
      outputUsd = (outputTokens * rates.outputPer1M + reasoningTokens * reasoningRate) / 1_000_000;
    }
  } else {
    outputUsd = (outputTokens * rates.outputPer1M) / 1_000_000;
  }

  const inputUsd = (uncachedInput * rates.inputPer1M + cached * cachedRate) / 1_000_000;
  return Math.round((inputUsd + outputUsd + searchUsd) * MICRO_PER_USD);
}

export function estimatePreventiveReserveMicroUsd(pricingPolicy, {
  model,
  requestedModel = model,
  maxOutputTokens = null,
  estimatedInputTokens = 0,
  webSearchEnabled = false,
  estimatedWebSearchCalls = 1,
}) {
  const matched = resolveModelRates(pricingPolicy, model, requestedModel);
  if (!matched || !validNonNegativeNumber(maxOutputTokens) || maxOutputTokens <= 0) return 0;
  const inputMicroUsd = (validNonNegativeNumber(estimatedInputTokens) ? estimatedInputTokens : 0) * matched.rates.inputPer1M;
  const outputRate = Math.max(matched.rates.outputPer1M, matched.rates.reasoningPer1M ?? 0);
  const outputMicroUsd = maxOutputTokens * outputRate;
  const searchMicroUsd = webSearchEnabled
    ? (resolveWebSearchRateUsd(pricingPolicy, model, requestedModel) ?? 0) * MICRO_PER_USD * estimatedWebSearchCalls
    : 0;
  return Math.ceil(inputMicroUsd + outputMicroUsd + searchMicroUsd);
}

// Reserve for the serialized prompt, schemas and history without a paid token count request.
export function createHttpCallHooks({
  budget, callJournal, role, requestedModel, resolvedModel, body, maxOutputTokens, pendingCalls = 0,
  estimatedWebSearchCalls = 0, readUsage,
}) {
  const estimatedInputTokens = Buffer.byteLength(body, "utf8");
  let callId;
  return {
    beforeAttempt({ isRetry, telemetry }) {
      budget?.assertCanStartCall({
        role,
        model: resolvedModel ?? requestedModel,
        requestedModel,
        pendingCalls: !callJournal && !budget?.recordStep ? pendingCalls + telemetry.callsStarted : 0,
        maxOutputTokens,
        estimatedInputTokens,
        webSearchEnabled: estimatedWebSearchCalls > 0,
        estimatedWebSearchCalls,
      });
      if (!callJournal) return;
      callId = randomUUID();
      callJournal.start(callId, { role, requestedModel, callsStarted: 1, retries: Number(isRetry), usageUnknown: true });
    },
    onAttemptComplete(attempt, data) {
      if (!callJournal && !budget?.recordStep) return;
      const usage = attempt.ok ? readUsage(data) : {
        usageUnknown: attempt.status == null || attempt.status === 408 || attempt.status >= 500 || attempt.errorCode === "INVALID_JSON",
      };
      const completion = {
        role,
        requestedModel,
        callsStarted: 1,
        callsCompleted: Number(attempt.ok),
        callsFailed: Number(!attempt.ok),
        retries: Number(attempt.attempt > 1),
        ...usage,
      };
      if (callJournal) callJournal.finish(callId, completion);
      else budget.recordStep(completion);
    },
  };
}

function emptyRoleStats() {
  return { started: 0, completed: 0, failed: 0, retries: 0 };
}

export function createBudgetTracker({
  maxApiCalls = null,
  maxTokens = null,
  maxBudgetUsd = null,
  allowEstimatedBudget = false,
  pricingPolicy = null,
  requestedExecutionModel = null,
  requestedJudgeModel = null,
} = {}) {
  const maxBudgetMicroUsd = maxBudgetUsd == null ? null : usdToMicroUsd(maxBudgetUsd);
  const seenEvents = new Set();
  const state = {
    limits: {
      maxApiCalls,
      maxTokens,
      maxBudgetUsd,
      maxBudgetMicroUsd,
      allowEstimatedBudget: Boolean(allowEstimatedBudget),
    },
    calls: {
      started: 0,
      completed: 0,
      failed: 0,
      retries: 0,
      webSearchCalls: 0,
      byRole: {
        execution: emptyRoleStats(),
        judge: emptyRoleStats(),
      },
    },
    tokens: {
      input: 0,
      output: 0,
      cachedInput: 0,
      reasoning: 0,
      total: 0,
      knownResponses: 0,
      unknownResponses: 0,
    },
    costMicroUsd: {
      reserved: 0,
      estimated: 0,
      providerReported: 0,
      effectiveKnown: 0,
      responsesWithProviderCost: 0,
      responsesWithEstimatedCost: 0,
      responsesWithUnknownCost: 0,
    },
    models: {
      requestedExecutionModel,
      requestedJudgeModel,
      observedExecutionModels: new Set(),
      observedJudgeModels: new Set(),
    },
    budgetStopped: false,
    budgetStopReason: null,
  };

  function limitGuarantees() {
    return {
      maxApiCalls: maxApiCalls == null ? "disabled" : "guaranteed_pre_call",
      maxTokens: maxTokens == null
        ? "disabled"
        : (allowEstimatedBudget || state.tokens.unknownResponses > 0
          ? "estimated_post_response_with_unknowns"
          : "post_response_checked_before_next_call"),
      maxBudgetUsd: maxBudgetMicroUsd == null
        ? "disabled"
        : (allowEstimatedBudget
          ? "estimated_override_unverified_costs"
          : pricingPolicy
            ? "pre_call_output_reserve_plus_post_response_estimated"
            : "provider_reported_post_response"),
    };
  }

  function snapshot() {
    return {
      limits: { ...state.limits },
      limitGuarantees: limitGuarantees(),
      calls: {
        started: state.calls.started,
        completed: state.calls.completed,
        failed: state.calls.failed,
        retries: state.calls.retries,
        webSearchCalls: state.calls.webSearchCalls,
        byRole: {
          execution: { ...state.calls.byRole.execution },
          judge: { ...state.calls.byRole.judge },
        },
      },
      tokens: { ...state.tokens },
      costMicroUsd: { ...state.costMicroUsd },
      costUsd: {
        reserved: microUsdToUsd(state.costMicroUsd.reserved),
        estimated: microUsdToUsd(state.costMicroUsd.estimated),
        providerReported: microUsdToUsd(state.costMicroUsd.providerReported),
        effectiveKnown: microUsdToUsd(state.costMicroUsd.effectiveKnown),
        hasUnknownCost: state.costMicroUsd.responsesWithUnknownCost > 0,
      },
      models: {
        requestedExecutionModel: state.models.requestedExecutionModel,
        observedExecutionModels: [...state.models.observedExecutionModels].sort(),
        requestedJudgeModel: state.models.requestedJudgeModel,
        observedJudgeModels: [...state.models.observedJudgeModels].sort(),
      },
      pricingPolicy: pricingPolicy
        ? {
          policyId: pricingPolicy.policyId,
          currency: pricingPolicy.currency,
          sha256: pricingPolicy.sha256,
          coveredModels: Object.keys(pricingPolicy.models).sort(),
          webSearchPricingConfigured: pricingPolicy.webSearchPerCallUsd != null
            || Object.values(pricingPolicy.models).some((entry) => entry.webSearchPerCallUsd != null),
        }
        : null,
      budgetStopped: state.budgetStopped,
      budgetStopReason: state.budgetStopReason,
    };
  }

  function stopWith(limitType, message) {
    state.budgetStopped = true;
    state.budgetStopReason = limitType;
    throw new BudgetExceededError(limitType, message, snapshot());
  }

  function assertCanStartCall({
    role = "execution",
    model = null,
    requestedModel = model,
    pendingCalls = 0,
    adapterReportsProviderCost = false,
    estimatedReserveMicroUsd = 0,
    maxOutputTokens = null,
    estimatedInputTokens = 0,
    webSearchEnabled = false,
    estimatedWebSearchCalls = 1,
  } = {}) {
    if (maxApiCalls != null && (state.calls.started + pendingCalls) >= maxApiCalls) {
      stopWith("max-api-calls", `Limite global de chamadas atingido (--max-api-calls=${maxApiCalls}).`);
    }
    if (maxTokens != null) {
      if (state.tokens.total >= maxTokens) {
        stopWith("max-tokens", `Limite global de tokens atingido (--max-tokens=${maxTokens}, acumulado=${state.tokens.total}).`);
      }
      if (state.tokens.unknownResponses > 0 && !allowEstimatedBudget) {
        stopWith("unknown-tokens", "Há respostas sem contagem de tokens reportada; não é possível garantir --max-tokens sem --allow-estimated-budget.");
      }
    }
    if (maxBudgetMicroUsd != null) {
      const hasPricing = resolveModelRates(pricingPolicy, model, requestedModel) !== null;
      if (!adapterReportsProviderCost && !hasPricing && !allowEstimatedBudget) {
        stopWith("unknown-cost", `Sem tabela de preços (--pricing) nem custo reportado pelo provedor para ${model ?? role}; interrompido preventivamente para proteger --max-budget-usd (use --pricing ou --allow-estimated-budget).`);
      }
      if (webSearchEnabled && !adapterReportsProviderCost && resolveWebSearchRateUsd(pricingPolicy, model, requestedModel) == null && !allowEstimatedBudget) {
        stopWith("unknown-tool-cost", `EVAL_WEB_SEARCH=1 gera cobranças de pesquisa externa não cobertas por --pricing para ${model ?? role}; informe webSearchPerCallUsd em --pricing ou use --allow-estimated-budget.`);
      }
      if (state.costMicroUsd.responsesWithUnknownCost > 0 && !allowEstimatedBudget) {
        stopWith("unknown-cost", "Há consumo com custo desconhecido; não é possível garantir --max-budget-usd sem --allow-estimated-budget.");
      }
      const computedReserve = estimatedReserveMicroUsd > 0
        ? estimatedReserveMicroUsd
        : estimatePreventiveReserveMicroUsd(pricingPolicy, {
          model,
          requestedModel,
          maxOutputTokens,
          estimatedInputTokens,
          webSearchEnabled,
          estimatedWebSearchCalls,
        });
      const projected = state.costMicroUsd.effectiveKnown + state.costMicroUsd.reserved + Math.max(0, computedReserve);
      if (projected > maxBudgetMicroUsd || (computedReserve === 0 && projected >= maxBudgetMicroUsd)) {
        stopWith("max-budget-usd", `Limite financeiro atingido ou insuficiente para reserva preventiva (--max-budget-usd=${maxBudgetUsd}, gasto+reserva=${microUsdToUsd(projected)}).`);
      }
    }
  }

  function recordStep({
    eventId = null,
    role = "execution",
    requestedModel = null,
    resolvedModel = null,
    callsStarted = 0,
    callsCompleted = 0,
    callsFailed = 0,
    retries = 0,
    webSearchCalls = 0,
    inputTokens = null,
    outputTokens = null,
    cachedInputTokens = null,
    reasoningTokens = null,
    reasoningTokensIncludedInOutput = true,
    providerCostUsd = null,
    reservedMicroUsd = 0,
    usageUnknown = null,
  } = {}) {
    if (eventId != null) {
      if (seenEvents.has(eventId)) return null;
      seenEvents.add(eventId);
    }

    const bucket = role === "judge" ? state.calls.byRole.judge : state.calls.byRole.execution;
    const started = Math.max(0, Number(callsStarted) || 0);
    const completed = Math.max(0, Number(callsCompleted) || 0);
    const failed = Math.max(0, Number(callsFailed) || 0);
    const retryCount = Math.max(0, Number(retries) || 0);
    const searchCount = Math.max(0, Number(webSearchCalls) || 0);

    state.calls.started += started;
    state.calls.completed += completed;
    state.calls.failed += failed;
    state.calls.retries += retryCount;
    state.calls.webSearchCalls += searchCount;
    bucket.started += started;
    bucket.completed += completed;
    bucket.failed += failed;
    bucket.retries += retryCount;

    if (typeof resolvedModel === "string" && resolvedModel.trim()) {
      if (role === "judge") state.models.observedJudgeModels.add(resolvedModel.trim());
      else state.models.observedExecutionModels.add(resolvedModel.trim());
    }

    const hasKnownTokens = validNonNegativeNumber(inputTokens) && validNonNegativeNumber(outputTokens);
    if (hasKnownTokens) {
      const cached = validNonNegativeNumber(cachedInputTokens) ? cachedInputTokens : 0;
      const reasoning = validNonNegativeNumber(reasoningTokens) ? reasoningTokens : 0;
      const extraReasoning = reasoningTokensIncludedInOutput ? 0 : reasoning;
      state.tokens.input += inputTokens;
      state.tokens.output += outputTokens;
      state.tokens.cachedInput += cached;
      state.tokens.reasoning += reasoning;
      state.tokens.total += inputTokens + outputTokens + extraReasoning;
      state.tokens.knownResponses++;
    } else if (completed > 0 || usageUnknown === true) {
      state.tokens.unknownResponses++;
    }

    if (Number.isSafeInteger(reservedMicroUsd) && reservedMicroUsd > 0) {
      state.costMicroUsd.reserved += reservedMicroUsd;
    }

    const providerMicro = usdToMicroUsd(providerCostUsd);
    const estimatedMicro = estimateCostMicroUsd(pricingPolicy, {
      requestedModel,
      resolvedModel,
      inputTokens,
      outputTokens,
      cachedInputTokens,
      reasoningTokens,
      reasoningTokensIncludedInOutput,
      webSearchCalls: searchCount,
    });

    if (providerMicro != null) {
      state.costMicroUsd.providerReported += providerMicro;
      state.costMicroUsd.effectiveKnown += providerMicro;
      state.costMicroUsd.responsesWithProviderCost++;
    } else if (estimatedMicro != null) {
      state.costMicroUsd.estimated += estimatedMicro;
      state.costMicroUsd.effectiveKnown += estimatedMicro;
      state.costMicroUsd.responsesWithEstimatedCost++;
    } else if (started > 0 && usageUnknown !== false) {
      state.costMicroUsd.responsesWithUnknownCost++;
    }

    return {
      providerMicroUsd: providerMicro,
      estimatedMicroUsd: estimatedMicro,
      effectiveKnownMicroUsd: providerMicro ?? estimatedMicro,
      costStatus: providerMicro != null ? "provider_reported" : estimatedMicro != null ? "estimated" : "unknown",
    };
  }

  return {
    assertCanStartCall,
    recordStep,
    snapshot,
  };
}
