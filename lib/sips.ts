import { addMonths } from "@/lib/dates";
import type { Sip } from "@/lib/types";

/** The amount of the instalment `months` after the first, with the yearly increase. */
export const instalment = (sip: Pick<Sip, "amount" | "step_up">, months: number) => Math.round(sip.amount * Math.pow(1 + sip.step_up / 100, Math.floor(months / 12)) * 100) / 100;

/** Instalments due after `after`, up to and including `until`. */
export function dueDates(sip: Sip, after: string, until: string): { date: string; amount: number }[] {
  const found = [];
  for (let month = 0; month <= 600; month++) {
    const date = addMonths(sip.start_date, month);
    if (date > until || (sip.end_date && date > sip.end_date)) break;
    if (date > after) found.push({ date, amount: instalment(sip, month) });
  }
  return found;
}
