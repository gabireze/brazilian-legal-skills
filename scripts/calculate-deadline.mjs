import { parseArgs } from "node:util";

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const LEGAL_PRESETS = {
  "cdc-arrependimento": { days: 7, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 49" },
  "cdc-saneamento-vicio": { days: 30, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 18, § 1º" },
  "cdc-vicio-nao-duravel": { days: 30, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 26, I" },
  "cdc-vicio-duravel": { days: 90, mode: "calendar", extendToBusinessDay: false, sourceId: "BR-LEI-8078-1990", provision: "Art. 26, II" },
  "anpd-incidente-geral": { days: 3, mode: "business", extendToBusinessDay: false, sourceId: "BR-ANPD-RES-15-2024", provision: "Art. 6º" },
  "anpd-incidente-pequeno-porte": { days: 6, mode: "business", extendToBusinessDay: false, sourceId: "BR-ANPD-RES-2-2022", provision: "Art. 14 c/c Res. 15/2024" },
  "anpd-incidente-complementar": { days: 20, mode: "business", extendToBusinessDay: false, sourceId: "BR-ANPD-RES-15-2024", provision: "Art. 6º, § 3º" },
  "lgpd-acesso-completo": { days: 15, mode: "calendar", extendToBusinessDay: true, sourceId: "BR-LEI-13709-2018", provision: "Art. 19, II" },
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

// Anonymous Gregorian algorithm (Meeus/Jones/Butcher) for Easter Sunday.
function easterSundayUtc(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(Date.UTC(year, month - 1, day));
}

export function brazilNationalHolidays(year) {
  const holidays = [
    `${year}-01-01`, // Confraternização Universal
    `${year}-04-21`, // Tiradentes
    `${year}-05-01`, // Dia do Trabalho
    `${year}-09-07`, // Independência do Brasil
    `${year}-10-12`, // Nossa Senhora Aparecida
    `${year}-11-02`, // Finados
    `${year}-11-15`, // Proclamação da República
    `${year}-12-25`, // Natal
  ];
  if (year >= 2024) holidays.push(`${year}-11-20`); // Lei 14.759/2023 (Consciência Negra)
  const goodFriday = easterSundayUtc(year);
  goodFriday.setUTCDate(goodFriday.getUTCDate() - 2);
  holidays.push(formatIso(goodFriday));
  return new Set(holidays);
}

function isNonBusinessDay(date, holidayCache, extraHolidays) {
  const dow = date.getUTCDay();
  if (dow === 0 || dow === 6) return true;
  const year = date.getUTCFullYear();
  if (!holidayCache.has(year)) holidayCache.set(year, brazilNationalHolidays(year));
  const iso = formatIso(date);
  return holidayCache.get(year).has(iso) || extraHolidays.has(iso);
}

export function deadline(start, days, options = {}) {
  const { mode = "calendar", extendToBusinessDay = false, extraHolidays = [], preset = null } = options;
  if (!["calendar", "business"].includes(mode)) {
    throw new Error("Modo inválido; use 'calendar' ou 'business'.");
  }
  if (!Number.isSafeInteger(days) || days < 1 || days > 3660) {
    throw new Error("Informe uma data ISO e de 1 a 3660 dias.");
  }
  const date = parseIsoDate(start);
  const extras = new Set(extraHolidays.map((entry) => formatIso(parseIsoDate(entry))));
  const holidayCache = new Map();

  if (mode === "calendar") {
    date.setUTCDate(date.getUTCDate() + days);
  } else {
    let remaining = days;
    while (remaining > 0) {
      date.setUTCDate(date.getUTCDate() + 1);
      if (!isNonBusinessDay(date, holidayCache, extras)) remaining--;
    }
  }

  const nominalEnd = formatIso(date);
  let effectiveEnd = nominalEnd;
  let extended = false;
  if (mode === "calendar" && extendToBusinessDay) {
    const adjusted = new Date(date.getTime());
    while (isNonBusinessDay(adjusted, holidayCache, extras)) {
      adjusted.setUTCDate(adjusted.getUTCDate() + 1);
      extended = true;
    }
    effectiveEnd = formatIso(adjusted);
  }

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
    note: "Considera feriados nacionais federais; confirme feriados locais, pontos facultativos e regra específica vigente na data do fato.",
  };
  if (preset && LEGAL_PRESETS[preset]) {
    result.preset = preset;
    result.sourceId = LEGAL_PRESETS[preset].sourceId;
    result.provision = LEGAL_PRESETS[preset].provision;
  }
  return result;
}

if (process.argv[1] && import.meta.main) {
  const { values } = parseArgs({
    options: {
      start: { type: "string" },
      days: { type: "string" },
      mode: { type: "string" },
      preset: { type: "string" },
      "extend-to-business-day": { type: "boolean", default: false },
      "extra-holidays": { type: "string" },
      "list-presets": { type: "boolean", default: false },
    },
  });
  if (values["list-presets"]) {
    console.log(JSON.stringify(LEGAL_PRESETS, null, 2));
  } else {
    const presetConfig = values.preset ? LEGAL_PRESETS[values.preset] : null;
    if (values.preset && !presetConfig) {
      throw new Error(`Preset desconhecido: ${values.preset}. Use --list-presets.`);
    }
    const days = values.days != null
      ? (/^\d+$/.test(values.days) ? Number(values.days) : NaN)
      : presetConfig?.days ?? NaN;
    const mode = values.mode ?? presetConfig?.mode ?? "calendar";
    const extendToBusinessDay = values["extend-to-business-day"] || Boolean(presetConfig?.extendToBusinessDay);
    const extraHolidays = values["extra-holidays"]
      ? values["extra-holidays"].split(",").map((s) => s.trim()).filter(Boolean)
      : [];
    console.log(JSON.stringify(deadline(values.start ?? "", days, {
      mode, extendToBusinessDay, extraHolidays, preset: values.preset ?? null,
    }), null, 2));
  }
}
