/** A yearly rate as its monthly equivalent. */
export const monthlyRate = (yearly: number) => Math.pow(1 + yearly / 100, 1 / 12) - 1;

/** Value at the end of every month, starting with today. Money goes in at the start of a month and rises each year by `stepUp` percent. */
export function project(current: number, monthly: number, stepUp: number, yearly: number, months: number): { value: number; paid: number }[] {
  const r = monthlyRate(yearly);
  const path = [{ value: current, paid: current }];
  for (let month = 0; month < months; month++) {
    const amount = monthly * Math.pow(1 + stepUp / 100, Math.floor(month / 12));
    const last = path[month];
    path.push({ value: (last.value + amount) * (1 + r), paid: last.paid + amount });
  }
  return path;
}

/** Months until a target is reached, or null when 60 years isn't enough. */
export function monthsTo(target: number, current: number, monthly: number, stepUp: number, yearly: number): number | null {
  const at = project(current, monthly, stepUp, yearly, 720).findIndex((point) => point.value >= target);
  return at < 0 ? null : at;
}

/** Monthly amount, invested at the start of each month, that reaches a target. */
export function monthlyNeeded(target: number, current: number, yearly: number, months: number) {
  const r = monthlyRate(yearly);
  const grown = Math.pow(1 + r, months);
  return Math.max(0, (target - current * grown) / (r ? ((grown - 1) / r) * (1 + r) : months));
}

/** How long money lasts when some is taken out at the start of each month, rising yearly. Ends after 60 years. */
export function withdraw(amount: number, monthly: number, rise: number, yearly: number): { path: number[]; lasts: number | null } {
  const r = monthlyRate(yearly);
  const path = [amount];
  for (let month = 0; month < 720; month++) {
    const out = monthly * Math.pow(1 + rise / 100, Math.floor(month / 12));
    if (path[month] < out) return { path: [...path, 0], lasts: month };
    path.push((path[month] - out) * (1 + r));
  }
  return { path, lasts: null };
}

/** The money needed on the first day of retirement to spend `monthly` (rising with prices) for `years`. */
export function retirementPot(monthly: number, years: number, inflation: number, yearly: number) {
  const real = (1 + yearly / 100) / (1 + inflation / 100);
  const r = Math.pow(real, 1 / 12) - 1;
  const months = years * 12;
  return Math.abs(r) < 1e-9 ? monthly * months : (monthly * (1 - Math.pow(1 + r, -months)) * (1 + r)) / r;
}
