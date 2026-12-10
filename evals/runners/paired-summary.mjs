const samples = 5000;
const seed = 20261210;
const mean = (values) => values.reduce((total, value) => total + value, 0) / values.length;
const round = (value) => Number(value.toFixed(4));

export function pairedSummary(trials, read) {
  const groups = new Map();
  for (const { id, control, skill } of trials) {
    if (control == null || skill == null) continue;
    const a = read(control);
    const b = read(skill);
    if (a == null || b == null) continue;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(Number(b) - Number(a));
  }
  const scenarios = [...groups.values()].map(mean);
  let interval95 = null;
  if (scenarios.length >= 2) {
    // Resample whole scenarios to preserve dependence between repetitions of a prompt.
    let state = seed;
    const draws = Array.from({ length: samples }, () => {
      let total = 0;
      for (let i = 0; i < scenarios.length; i++) {
        state = (Math.imul(1664525, state) + 1013904223) >>> 0;
        total += scenarios[Math.floor(state / 0x100000000 * scenarios.length)];
      }
      return total / scenarios.length;
    }).sort((a, b) => a - b);
    interval95 = [round(draws[Math.floor(samples * 0.025)]), round(draws[Math.ceil(samples * 0.975) - 1])];
  }
  return {
    difference: scenarios.length ? round(mean(scenarios)) : null,
    scenarios: scenarios.length,
    pairs: [...groups.values()].reduce((total, group) => total + group.length, 0),
    interval95,
  };
}
