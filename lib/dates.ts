const india = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" });

/** Today's (or the given moment's) date in India, as YYYY-MM-DD. */
export function indiaDate(moment = new Date()) {
  return india.format(moment);
}

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/** Moves a date by whole months, keeping to the last day of shorter months. */
export function addMonths(date: string, months: number) {
  const [year, month, day] = date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month + months, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, last))).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number) {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}
