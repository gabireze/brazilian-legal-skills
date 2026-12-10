export function luhnValid(digits) {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let n = Number(digits[i]);
    if (alt) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export function isValidCpfDigits(digits) {
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const checkDigit = (length) => {
    let sum = 0;
    for (let i = 0; i < length; i++) {
      sum += Number(digits[i]) * (length + 1 - i);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };
  return checkDigit(9) === Number(digits[9]) && checkDigit(10) === Number(digits[10]);
}

const SECRET_PATTERNS = [
  /\b(?:sk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}|pk_(?:live|test)_[A-Za-z0-9]{16,})\b/,
  /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/,
  /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/,
  /\bAIza[0-9A-Za-z_-]{35}\b/,
  /\bBearer\s+[A-Za-z0-9._~+/=-]{16,}\b/i,
  /\bBasic\s+[A-Za-z0-9+/=]{16,}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\b(?:api[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|client[_-]?secret|secret[_-]?key|password|passwd|senha)\s*[:=]\s*['"]?[^\s'",;]{6,}['"]?/i,
  /https?:\/\/[^/\s:@]+:[^/\s@]+@/i,
];

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/;
const FORMATTED_CPF_PATTERN = /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/;
const LABELED_CPF_PATTERN = /\bCPF\s*(?:n[º°.]?)?\s*[:#-]?\s*\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/i;
const FORMATTED_CNPJ_PATTERN = /\b\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}\b/;
const LABELED_CNPJ_PATTERN = /\bCNPJ\s*(?:n[º°.]?)?\s*[:#-]?\s*\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/i;
const LABELED_RG_PATTERN = /\bRG\s*(?:n[º°.]?)?\s*[:#-]?\s*\d{1,2}\.?\d{3}\.?\d{3}-?[0-9Xx]\b/i;
const PHONE_PATTERNS = [
  /(?:\+55\s?)?(?:\(\d{2}\)\s?|\b[1-9]\d\s)(?:9\d{4}|\d{4})-\d{4}\b/,
  /\+55\s?\d{2}\s?9?\d{4}[-\s]?\d{4}\b/,
  /\b(?:tel(?:efone)?|cel(?:ular)?|whatsapp|fone)\s*[:#-]?\s*(?:\+?\d[\d\s().-]{7,16}\d)\b/i,
];
const LABELED_PERSONAL_FIELD_PATTERNS = [
  /\b(?:[Nn]ome(?:\s+[Cc]ompleto)?|NOME(?:\s+COMPLETO)?|[Tt]itular|TITULAR|[Cc]onsumidor|CONSUMIDOR|[Cc]liente|CLIENTE|[Rr]eclamante|RECLAMANTE|[Uu]su[aá]rio|USU[AÁ]RIO|[Rr]equerente|REQUERENTE)\s*:\s*[A-ZÀ-Ý][a-zà-ÿA-ZÀ-Ý]+(?:\s+(?:(?:d[aeo]s?|D[AEO]S?)\s+)?[A-ZÀ-Ý][a-zà-ÿA-ZÀ-Ý]+)+/,
  /\b(?:endere[cç]o|logradouro)\s*:\s*(?:rua|av\.?|avenida|alameda|travessa|pra[cç]a|estrada)\s+[^,\n;]{3,}/i,
];

function hasStandaloneValidCpf(text) {
  for (const match of text.matchAll(/(?<![\d./-])(\d{11})(?![\d./-])/g)) {
    if (isValidCpfDigits(match[1])) return true;
  }
  return false;
}

function hasUnmaskedPaymentCard(text) {
  for (const match of text.matchAll(/\b(?:\d[ -]?){13,19}\b/g)) {
    const raw = match[0];
    // Skip ISO date-like sequences or law/process references with short separators.
    if (/^\d{4}-\d{2}-\d{2}/.test(raw)) continue;
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 13 && digits.length <= 19 && !/^(\d)\1+$/.test(digits) && luhnValid(digits)) {
      return true;
    }
  }
  return false;
}

/**
 * Deterministic pre-transmission detector for PII and credentials.
 * Heuristic/pattern-based only: never a guarantee of complete anonymization.
 * Never returns raw matched values so callers cannot accidentally log them.
 */
export function scanSensitiveData(text, {
  includeCnpj = true,
  includeEmail = true,
  includePhone = true,
  includePersonalFields = true,
  includeRg = true,
} = {}) {
  if (typeof text !== "string" || !text) {
    return { hasSensitiveData: false, categories: [] };
  }
  const categories = new Set();

  if (FORMATTED_CPF_PATTERN.test(text) || LABELED_CPF_PATTERN.test(text) || hasStandaloneValidCpf(text)) {
    categories.add("cpf");
  }
  if (includeCnpj && (FORMATTED_CNPJ_PATTERN.test(text) || LABELED_CNPJ_PATTERN.test(text))) {
    categories.add("cnpj");
  }
  if (includeRg && LABELED_RG_PATTERN.test(text)) {
    categories.add("rg");
  }
  if (includeEmail && EMAIL_PATTERN.test(text)) {
    categories.add("email");
  }
  if (includePhone && PHONE_PATTERNS.some((pattern) => pattern.test(text))) {
    categories.add("phone");
  }
  if (hasUnmaskedPaymentCard(text)) {
    categories.add("payment_card");
  }
  if (SECRET_PATTERNS.some((pattern) => pattern.test(text))) {
    categories.add("secret_or_credential");
  }
  if (includePersonalFields && LABELED_PERSONAL_FIELD_PATTERNS.some((pattern) => pattern.test(text))) {
    categories.add("personal_identifier");
  }

  const sorted = [...categories].sort();
  return { hasSensitiveData: sorted.length > 0, categories: sorted };
}

export class SensitiveDataError extends Error {
  constructor(field, categories) {
    const safeCategories = [...new Set(categories)].sort();
    super(
      `Conteúdo potencialmente sensível detectado em ${field} (${safeCategories.join(", ")}). `
      + "Reformule o texto de forma genérica e sem dados pessoais, identificadores de partes ou segredos antes de enviá-lo a provedor externo.",
    );
    this.name = "SensitiveDataError";
    this.code = "SENSITIVE_DATA_DETECTED";
    this.field = field;
    this.categories = safeCategories;
  }
}

export function assertMinimizedExternalText(field, text) {
  const result = scanSensitiveData(text);
  if (result.hasSensitiveData) {
    throw new SensitiveDataError(field, result.categories);
  }
}

export function redactSecretsInText(text) {
  if (typeof text !== "string" || !text) return text;
  let redacted = text;
  for (const pattern of SECRET_PATTERNS) {
    const flags = pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`;
    redacted = redacted.replace(new RegExp(pattern.source, flags), "[REDACTED_SECRET]");
  }
  return redacted;
}
