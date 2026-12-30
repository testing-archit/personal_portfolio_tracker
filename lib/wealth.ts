import { addMonths, daysBetween } from "@/lib/dates";
import type { Asset, AssetKind } from "@/lib/types";

export const KINDS: Record<AssetKind, { name: string; color: string; hint: string }> = {
  fd: { name: "Fixed deposit", color: "#7c9cf0", hint: "Grows at its rate until it matures" },
  ppf: { name: "PPF", color: "#25b5d3", hint: "Balance from your passbook" },
  epf: { name: "EPF", color: "#9a82f7", hint: "Balance from the EPFO passbook" },
  nps: { name: "NPS", color: "#c792ea", hint: "Latest value from your NPS account" },
  gold: { name: "Gold", color: "#f0b429", hint: "Valued by weight at today's world price" },
  property: { name: "Property", color: "#f08a4b", hint: "Your own estimate" },
  cash: { name: "Bank and cash", color: "#8a97ab", hint: "Savings account balances" },
  other: { name: "Other", color: "#b9a48c", hint: "Anything else worth counting" },
  loan: { name: "Loan", color: "#ff6b6b", hint: "What you still owe" },
};

/** What an asset is worth, or what a loan still has to pay, on a day. Null when gold has no price. */
export function assetValue(asset: Asset, today: string, goldGram: number | null): number | null {
  if (asset.kind === "gold" && asset.grams) return goldGram === null ? asset.amount : asset.grams * goldGram;
  const amount = asset.amount ?? 0;
  const rate = asset.rate ?? 0;
  if (asset.kind === "loan") {
    if (!asset.emi) return amount;
    let owed = amount;
    for (let month = 1; owed > 0 && addMonths(asset.as_of, month) <= today; month++) owed = owed * (1 + rate / 1200) - asset.emi;
    return Math.max(0, owed);
  }
  const until = asset.end_date && asset.end_date < today ? asset.end_date : today;
  const years = Math.max(0, daysBetween(asset.as_of, until) / 365.25);
  // Banks add interest to deposits every quarter; provident funds once a year.
  return asset.kind === "fd" ? amount * Math.pow(1 + rate / 400, 4 * years) : amount * Math.pow(1 + rate / 100, years);
}

/** When a loan ends at its current instalment, or null if it never would. */
export function loanEnds(asset: Asset): string | null {
  if (!asset.emi || !asset.amount) return null;
  let owed = asset.amount;
  for (let month = 1; month <= 600; month++) {
    owed = owed * (1 + (asset.rate ?? 0) / 1200) - asset.emi;
    if (owed <= 0) return addMonths(asset.as_of, month);
  }
  return null;
}
