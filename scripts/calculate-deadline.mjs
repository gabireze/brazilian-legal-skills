import { parseArgs } from "node:util";
import { isEntryPoint } from "./lib/entry-point.mjs";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const CALENDAR_METADATA = Object.freeze({
  id: "br-national-fixed",
  version: "2024.1",
  statutoryBasis: "Feriados nacionais civis fixos (Lei 662/1949, Lei 6.802/1980, Lei 10.607/2002 e Lei 14.759/2023 a partir de 2024).",
});

export const LEGAL_PRESETS = {
  "cdc-arrependimento": {
    days: 7, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 49",
    applicability: "Contratação fora do estabelecimento comercial. Use a data de assinatura ou de recebimento, conforme o caso.",
  },
  "cdc-saneamento-vicio": {
    days: 30, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 18, §§ 1º a 3º",
    applicability: "Prazo padrão para sanar vício do produto. Confirme o termo inicial, eventual prazo convencionado e as hipóteses de exercício imediato das alternativas.",
  },
  "cdc-vicio-nao-duravel": {
    days: 30, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 26, I e §§ 1º a 3º",
    applicability: "Reclamação por vício de produto ou serviço não durável. Use a entrega efetiva, o término do serviço ou a data em que o vício oculto se evidenciou. Verifique causas que obstam a decadência.",
  },
  "cdc-vicio-duravel": {
    days: 90, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 26, II e §§ 1º a 3º",
    applicability: "Reclamação por vício de produto ou serviço durável. Use a entrega efetiva, o término do serviço ou a data em que o vício oculto se evidenciou. Verifique causas que obstam a decadência.",
  },
  "anpd-incidente-geral": {
    days: 3, mode: "business", extendToBusinessDay: false, sourceId: "BR-ANPD-RES-15-2024", provision: "Art. 6º, caput e § 1º",
    applicability: "Comunicação inicial à ANPD de incidente com risco ou dano relevante. Use a data em que o controlador soube que dados pessoais foram afetados. Verifique prazo em legislação específica e eventual contagem em dobro.",
  },
  "anpd-incidente-pequeno-porte": {
    days: 6, mode: "business", extendToBusinessDay: false, sourceId: "BR-ANPD-RES-15-2024", provision: "Art. 6º, caput e §§ 1º e 8º",
    applicability: "Comunicação inicial à ANPD desde a ciência do controlador de que dados pessoais foram afetados. Confirme a elegibilidade ao prazo em dobro conforme a Resolução CD/ANPD nº 2/2022 e eventual prazo em legislação específica.",
  },
  "anpd-incidente-complementar": {
    days: 20, mode: "business", extendToBusinessDay: false, sourceId: "BR-ANPD-RES-15-2024", provision: "Art. 6º, §§ 3º e 8º",
    applicability: "Complementação fundamentada à ANPD a partir da comunicação inicial. Confirme eventual elegibilidade à contagem em dobro antes de usar o prazo padrão.",
  },
  "lgpd-acesso-completo": {
    days: 15, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-13709-2018", provision: "Art. 19, II",
    applicability: "Declaração completa de confirmação ou acesso a dados pessoais. Use a data do requerimento do titular e confira eventual regra específica de contagem ou vencimento.",
  },
};

function parseIsoDate(value) {
  if (typeof value !== "string" || !ISO_DATE.test(value)) {
    throw new Error(`Data ISO inválida (use AAAA-MM-DD): ${value}`);
  }
  const date = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new Error(`Data inválida: ${value}`);
  }
  return date;
}

function formatIso(date) {
  if (date.getUTCFullYear() > 9999) throw new Error("Resultado fora do intervalo ISO suportado.");
  return date.toISOString().slice(0, 10);
}

export function brazilNationalHolidays(year) {
  const dates = ["01-01", "04-21", "05-01", "09-07", "10-12", "11-02", "11-15", "12-25"];
  if (year >= 2024) dates.push("11-20"); // Lei 14.759/2023 (Consciência Negra)
  return new Set(dates.map((date) => `${String(year).padStart(4, "0")}-${date}`));
}

function inspectNonBusinessDay(date, holidayCache, extraHolidays) {
  const dow = date.getUTCDay();
  const isWeekend = dow === 0 || dow === 6;
  const year = date.getUTCFullYear();
  if (!holidayCache.has(year)) holidayCache.set(year, brazilNationalHolidays(year));
  const iso = formatIso(date);
  const isNationalFixed = holidayCache.get(year).has(iso);
  const isExtra = extraHolidays.has(iso);
  return {
    iso,
    isNonBusiness: isWeekend || isNationalFixed || isExtra,
    isWeekend,
    isNationalFixed,
    isExtra,
  };
}

function recordAppliedHoliday(appliedMap, dayInfo) {
  if (dayInfo.isWeekend) return;
  const sources = [];
  if (dayInfo.isNationalFixed) sources.push("national_fixed");
  if (dayInfo.isExtra) sources.push("extra");
  if (sources.length > 0 && !appliedMap.has(dayInfo.iso)) {
    appliedMap.set(dayInfo.iso, sources);
  }
}

export function deadline(start, days, options = {}) {
  const { extraHolidays = [], preset = null } = options;
  if (preset !== null && !Object.hasOwn(LEGAL_PRESETS, preset)) {
    throw new Error(`Preset desconhecido: ${preset}. Use --list-presets.`);
  }
  const rule = preset === null ? undefined : LEGAL_PRESETS[preset];
  const { mode = rule?.mode ?? "calendar", extendToBusinessDay = rule?.extendToBusinessDay ?? false } = options;
  days ??= rule?.days;
  if (rule && (days !== rule.days || mode !== rule.mode || extendToBusinessDay !== rule.extendToBusinessDay)) {
    throw new Error(`Parâmetros incompatíveis com o preset ${preset}. Para um cálculo personalizado, omita --preset.`);
  }
  if (!["calendar", "business"].includes(mode)) {
    throw new Error("Modo inválido; use 'calendar' ou 'business'.");
  }
  if (!Number.isSafeInteger(days) || days < 1 || days > 3660) {
    throw new Error("Informe uma data ISO e de 1 a 3660 dias.");
  }
  const date = parseIsoDate(start);
  const extras = new Set(extraHolidays.map((entry) => formatIso(parseIsoDate(entry))));
  const extraHolidaysProvided = [...extras].sort();
  const holidayCache = new Map();
  const appliedHolidays = new Map();

  if (mode === "calendar") {
    date.setUTCDate(date.getUTCDate() + days);
  } else {
    let remaining = days;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      const dayInfo = inspectNonBusinessDay(date, holidayCache, extras);
      if (dayInfo.isNonBusiness) {
        recordAppliedHoliday(appliedHolidays, dayInfo);
      } else {
        remaining--;
      }
    }
  }

  const nominalEnd = formatIso(date);
  let effectiveEnd = nominalEnd;
  let extended = false;
  if (mode === "calendar" && extendToBusinessDay) {
    const adjusted = new Date(date.getTime());
    while (true) {
      const dayInfo = inspectNonBusinessDay(adjusted, holidayCache, extras);
      if (!dayInfo.isNonBusiness) break;
      recordAppliedHoliday(appliedHolidays, dayInfo);
      adjusted.setUTCDate(adjusted.getUTCDate() + 1);
      extended = true;
    }
    effectiveEnd = formatIso(adjusted);
  }

  const calendarUsed = mode === "business" || extendToBusinessDay;
  const completeness = !calendarUsed
    ? "not_applicable_calendar_days"
    : extraHolidaysProvided.length > 0
      ? "partial_fixed_national_plus_extras"
      : "partial_fixed_national_only";
  const holidaysApplied = [...appliedHolidays.entries()]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([iso, sources]) => ({ date: iso, sources }));

  const assumptions = [
    "A contagem exclui o dia do termo inicial informado em start e utiliza calendário gregoriano em UTC sem efeito de horário de verão.",
    mode === "business"
      ? "Dias úteis pulam sábados, domingos, feriados nacionais fixos do calendário-base e datas fornecidas em extraHolidays."
      : extendToBusinessDay
        ? "Dias corridos contam todos os dias civis e prorrogam o vencimento para o próximo dia útil conforme o calendário-base e extraHolidays."
        : "Dias corridos contam todos os dias civis sem prorrogação automática do vencimento.",
  ];
  const limitations = [
    "Cálculo estritamente matemático; não confirma juridicamente o termo inicial, a regra vigente na data do fato nem eventual suspensão, interrupção, decadência ou contagem em dobro.",
    "Feriados móveis (como Sexta-Feira da Paixão, Carnaval e Corpus Christi), feriados estaduais/municipais, pontos facultativos e suspensões administrativas ou forenses não são inferidos automaticamente e devem ser informados em extraHolidays quando aplicáveis.",
  ];

  const result = {
    start,
    days,
    mode,
    nominalEnd,
    effectiveEnd,
    extendedToBusinessDay: extended,
    basis: mode === "business"
      ? "brazil_business_days_excluding_start"
      : "calendar_days_excluding_start",
    calculationStatus: "mathematical_calculation_only",
    legalConfirmationRequired: true,
    calendar: {
      id: CALENDAR_METADATA.id,
      version: CALENDAR_METADATA.version,
      statutoryBasis: CALENDAR_METADATA.statutoryBasis,
      usedForCalculation: calendarUsed,
      completeness,
      extraHolidaysProvided,
      holidaysApplied,
    },
    legalRule: rule
      ? {
        preset,
        sourceId: rule.sourceId,
        provision: rule.provision,
        applicability: rule.applicability,
        presetVersion: "2026-12-10",
      }
      : null,
    assumptions,
    limitations,
    note: "Para dias úteis, usa fins de semana, feriados nacionais fixos e datas informadas. Confira o calendário aplicável e inclua feriados locais, Sexta-Feira da Paixão e suspensões de expediente quando couber.",
  };
  if (rule) {
    Object.assign(result, { preset, sourceId: rule.sourceId, provision: rule.provision, applicability: rule.applicability });
  }
  return result;
}

if (isEntryPoint(import.meta)) {
  const { values } = parseArgs({
    options: {
      start: { type: "string" },
      days: { type: "string" },
      mode: { type: "string" },
      preset: { type: "string" },
      "extend-to-business-day": { type: "boolean" },
      "extra-holidays": { type: "string" },
      "list-presets": { type: "boolean", default: false },
    },
  });
  if (values["list-presets"]) {
    console.log(JSON.stringify(LEGAL_PRESETS, null, 2));
  } else {
    const days = values.days != null
      ? (/^\d+$/.test(values.days) ? Number(values.days) : NaN)
      : undefined;
    const extraHolidays = values["extra-holidays"]
      ? values["extra-holidays"].split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    console.log(JSON.stringify(deadline(values.start ?? "", days, {
      mode: values.mode, extendToBusinessDay: values["extend-to-business-day"], extraHolidays, preset: values.preset ?? null,
    }), null, 2));
  }
}
