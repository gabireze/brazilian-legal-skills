export const RETRYABLE_STATUSES = new Set([408, 429, 500, 502, 503, 504, 529]);

export const DEFAULT_RETRY_POLICY = Object.freeze({
  maxAttempts: 4,
  baseDelayMs: 500,
  maxDelayMs: 15_000,
  maxTotalDurationMs: 120_000,
  timeoutMs: 90_000,
});

const RETRYABLE_ERROR_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "ECONNREFUSED",
  "EAI_AGAIN",
  "ENOTFOUND",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "UND_ERR_SOCKET",
]);

export class AdapterHttpError extends Error {
  constructor(message, {
    httpStatus = null,
    retryable = false,
    code = "ADAPTER_HTTP_ERROR",
    requestId = null,
    telemetry = null,
    cause = undefined,
  } = {}) {
    super(message, cause === undefined ? undefined : { cause });
    this.name = "AdapterHttpError";
    this.httpStatus = httpStatus;
    this.retryable = retryable;
    this.code = code;
    this.requestId = requestId;
    this.telemetry = telemetry;
  }
}

export function parseRetryAfterMs(headerValue, nowMs = Date.now()) {
  if (typeof headerValue !== "string") return null;
  const trimmed = headerValue.trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds * 1000) : null;
  }
  const timestamp = Date.parse(trimmed);
  if (!Number.isFinite(timestamp)) return null;
  return Math.max(0, timestamp - nowMs);
}

export function isRetryableNetworkError(error) {
  if (!error || typeof error !== "object") return false;
  if (error.code === "BUDGET_EXCEEDED") return false;
  if (error.name === "AbortError" || error.name === "TimeoutError") return true;
  if (error.name === "TypeError") return true;
  const code = error.code ?? error.cause?.code;
  return typeof code === "string" && RETRYABLE_ERROR_CODES.has(code);
}

export function computeBackoffMs({
  attempt,
  baseDelayMs = DEFAULT_RETRY_POLICY.baseDelayMs,
  maxDelayMs = DEFAULT_RETRY_POLICY.maxDelayMs,
  retryAfterMs = null,
  random = Math.random,
}) {
  if (retryAfterMs != null) {
    return Math.max(0, Math.min(maxDelayMs, Math.ceil(retryAfterMs)));
  }
  const exp = Math.min(maxDelayMs, baseDelayMs * (2 ** Math.max(0, attempt - 1)));
  const factor = 0.5 + 0.5 * Math.min(1, Math.max(0, Number(random())));
  return Math.max(0, Math.round(exp * factor));
}

function defaultSleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizePolicy(policy = {}) {
  const merged = { ...DEFAULT_RETRY_POLICY, ...policy };
  if (!Number.isInteger(merged.maxAttempts) || merged.maxAttempts < 1 || merged.maxAttempts > 10) {
    throw new Error("maxAttempts deve ser um inteiro entre 1 e 10.");
  }
  for (const key of ["baseDelayMs", "maxDelayMs", "maxTotalDurationMs", "timeoutMs"]) {
    if (typeof merged[key] !== "number" || !Number.isFinite(merged[key]) || merged[key] < 0) {
      throw new Error(`Parâmetro de retry inválido: ${key}`);
    }
  }
  return merged;
}

export async function fetchJsonWithRetry({
  url,
  init,
  provider = "adapter",
  policy = {},
  beforeAttempt = null,
  onAttemptComplete = null,
  fetchImpl = globalThis.fetch,
  sleepImpl = defaultSleep,
  nowImpl = () => Date.now(),
  randomImpl = Math.random,
}) {
  const config = normalizePolicy(policy);
  const startedWallMs = nowImpl();
  const telemetry = {
    callsStarted: 0,
    callsCompleted: 0,
    callsFailed: 0,
    retries: 0,
    totalLatencyMs: 0,
    attempts: [],
  };

  for (let attempt = 1; attempt <= config.maxAttempts; attempt++) {
    if (beforeAttempt) {
      try {
        await beforeAttempt({ attempt, isRetry: attempt > 1, telemetry: structuredClone(telemetry) });
      } catch (error) {
        if (error && typeof error === "object" && !error.telemetry) error.telemetry = structuredClone(telemetry);
        throw error;
      }
    }

    telemetry.callsStarted++;
    const attemptStart = nowImpl();
    try {
      const res = await fetchImpl(url, {
        ...init,
        redirect: "error",
        signal: AbortSignal.timeout(config.timeoutMs),
      });
      const latencyMs = Math.max(0, Math.round(nowImpl() - attemptStart));
      telemetry.totalLatencyMs += latencyMs;
      const requestId = res.headers?.get?.("x-request-id") ?? null;

      if (res.ok) {
        let data;
        try {
          data = await res.json();
        } catch (parseError) {
          telemetry.callsFailed++;
          const record = { attempt, status: res.status, ok: false, retryable: false, delayMs: 0, latencyMs, errorCode: "INVALID_JSON" };
          telemetry.attempts.push(record);
          await onAttemptComplete?.(record);
          throw new AdapterHttpError(`${provider}: resposta JSON inválida (HTTP ${res.status}).`, {
            httpStatus: res.status,
            retryable: false,
            code: "INVALID_JSON",
            requestId,
            telemetry: structuredClone(telemetry),
            cause: parseError,
          });
        }
        telemetry.callsCompleted++;
        const record = { attempt, status: res.status, ok: true, retryable: false, delayMs: 0, latencyMs, errorCode: null };
        telemetry.attempts.push(record);
        await onAttemptComplete?.(record);
        return { data, status: res.status, requestId, telemetry };
      }

      telemetry.callsFailed++;
      const retryable = RETRYABLE_STATUSES.has(res.status);
      const retryAfterMs = parseRetryAfterMs(res.headers?.get?.("retry-after") ?? null, nowImpl());
      const remainingMs = config.maxTotalDurationMs - Math.max(0, nowImpl() - startedWallMs);
      const canRetry = retryable && attempt < config.maxAttempts;

      if (!canRetry) {
        const record = { attempt, status: res.status, ok: false, retryable, delayMs: 0, latencyMs, errorCode: `HTTP_${res.status}` };
        telemetry.attempts.push(record);
        await onAttemptComplete?.(record);
        const suffix = requestId ? ` (request ${requestId})` : "";
        throw new AdapterHttpError(`${provider} HTTP ${res.status}${suffix}.`, {
          httpStatus: res.status,
          retryable,
          code: `HTTP_${res.status}`,
          requestId,
          telemetry: structuredClone(telemetry),
        });
      }

      if (retryAfterMs != null && retryAfterMs > remainingMs) {
        const record = { attempt, status: res.status, ok: false, retryable: true, delayMs: 0, latencyMs, errorCode: "RETRY_DURATION_EXCEEDED" };
        telemetry.attempts.push(record);
        await onAttemptComplete?.(record);
        throw new AdapterHttpError(`${provider} HTTP ${res.status}: Retry-After excede a duração máxima de retry.`, {
          httpStatus: res.status,
          retryable: true,
          code: "RETRY_DURATION_EXCEEDED",
          requestId,
          telemetry: structuredClone(telemetry),
        });
      }

      const delayMs = computeBackoffMs({
        attempt,
        baseDelayMs: config.baseDelayMs,
        maxDelayMs: config.maxDelayMs,
        retryAfterMs,
        random: randomImpl,
      });

      if (delayMs > remainingMs) {
        const record = { attempt, status: res.status, ok: false, retryable: true, delayMs: 0, latencyMs, errorCode: "RETRY_DURATION_EXCEEDED" };
        telemetry.attempts.push(record);
        await onAttemptComplete?.(record);
        throw new AdapterHttpError(`${provider} HTTP ${res.status}: limite de duração total de retry atingido.`, {
          httpStatus: res.status,
          retryable: true,
          code: "RETRY_DURATION_EXCEEDED",
          requestId,
          telemetry: structuredClone(telemetry),
        });
      }

      const record = { attempt, status: res.status, ok: false, retryable: true, delayMs, latencyMs, errorCode: `HTTP_${res.status}` };
      telemetry.attempts.push(record);
      await onAttemptComplete?.(record);
      telemetry.retries++;
      if (delayMs > 0) await sleepImpl(delayMs);
    } catch (error) {
      if (error instanceof AdapterHttpError || error?.code === "BUDGET_EXCEEDED") throw error;

      const latencyMs = Math.max(0, Math.round(nowImpl() - attemptStart));
      telemetry.totalLatencyMs += latencyMs;
      telemetry.callsFailed++;
      const retryable = isRetryableNetworkError(error);
      const errorCode = error?.name === "TimeoutError" || error?.name === "AbortError"
        ? "TIMEOUT"
        : String(error?.code ?? error?.cause?.code ?? error?.name ?? "NETWORK_ERROR");
      const remainingMs = config.maxTotalDurationMs - Math.max(0, nowImpl() - startedWallMs);

      if (!retryable || attempt >= config.maxAttempts) {
        const record = { attempt, status: null, ok: false, retryable, delayMs: 0, latencyMs, errorCode };
        telemetry.attempts.push(record);
        await onAttemptComplete?.(record);
        throw new AdapterHttpError(`${provider}: falha de transporte (${errorCode}).`, {
          httpStatus: null,
          retryable,
          code: errorCode,
          telemetry: structuredClone(telemetry),
          cause: error,
        });
      }

      const delayMs = computeBackoffMs({
        attempt,
        baseDelayMs: config.baseDelayMs,
        maxDelayMs: config.maxDelayMs,
        random: randomImpl,
      });

      if (delayMs > remainingMs) {
        const record = { attempt, status: null, ok: false, retryable: true, delayMs: 0, latencyMs, errorCode: "RETRY_DURATION_EXCEEDED" };
        telemetry.attempts.push(record);
        await onAttemptComplete?.(record);
        throw new AdapterHttpError(`${provider}: duração máxima de retry excedida após ${errorCode}.`, {
          httpStatus: null,
          retryable: true,
          code: "RETRY_DURATION_EXCEEDED",
          telemetry: structuredClone(telemetry),
          cause: error,
        });
      }

      const record = { attempt, status: null, ok: false, retryable: true, delayMs, latencyMs, errorCode };
      telemetry.attempts.push(record);
      await onAttemptComplete?.(record);
      telemetry.retries++;
      if (delayMs > 0) await sleepImpl(delayMs);
    }
  }

  throw new AdapterHttpError(`${provider}: número máximo de tentativas excedido.`, {
    retryable: true,
    code: "MAX_ATTEMPTS_EXCEEDED",
    telemetry: structuredClone(telemetry),
  });
}
