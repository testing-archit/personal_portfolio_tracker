import type { Holding } from "@/lib/types";

/** What some holdings are worth now, in rupees. */
export const worth = (holdings: Pick<Holding, "currentValue">[]) => holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
/** What was paid for the units still held. */
export const paidFor = (holdings: Pick<Holding, "invested_amount">[]) => holdings.reduce((sum, holding) => sum + holding.invested_amount, 0);
