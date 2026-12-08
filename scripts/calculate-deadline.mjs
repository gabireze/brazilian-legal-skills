import { parseArgs } from "node:util";

export function deadline(start, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isSafeInteger(days) || days < 1 || days > 3660) {
    throw new Error("Informe uma data ISO e de 1 a 3660 dias corridos.");
  }
  const date = new Date(`${start}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== start) throw new Error("Data inválida.");
  date.setUTCDate(date.getUTCDate() + days);
  if (date.getUTCFullYear() > 9999) throw new Error("Resultado fora do intervalo ISO suportado.");
  return { start, days, nominalEnd: date.toISOString().slice(0, 10), basis: "calendar_days_excluding_start" };
}

if (process.argv[1] && import.meta.main) {
  const { values } = parseArgs({ options: { start: { type: "string" }, days: { type: "string" } } });
  console.log(JSON.stringify(deadline(values.start ?? "", /^\d+$/.test(values.days ?? "") ? Number(values.days) : NaN), null, 2));
}
