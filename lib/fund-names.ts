export const CATEGORIES = ["Large Cap", "Mid Cap", "Small Cap", "Flexi Cap", "Index", "Gold ETF", "Debt", "Hybrid", "Shares", "Other"];

export function shortName(name: string) {
  const short = name.replace(/\(.*?\)/g, "").split(/\s*-\s*|\s+(?=direct|regular|growth)/i)[0].replace(/\s+fund\s*$/i, "").trim().slice(0, 80);
  return short.length >= 2 ? short : name.slice(0, 80);
}

export function guessCategory(name: string) {
  const rules: [RegExp, string][] = [[/index|nifty|sensex/i, "Index"], [/small\s*cap/i, "Small Cap"], [/large\s*(&|and)\s*mid/i, "Other"], [/mid\s*cap/i, "Mid Cap"], [/flexi/i, "Flexi Cap"], [/large\s*cap|bluechip/i, "Large Cap"], [/liquid|debt|bond|gilt|duration|overnight/i, "Debt"], [/hybrid|balanced|arbitrage/i, "Hybrid"]];
  return rules.find(([pattern]) => pattern.test(name))?.[1] ?? "Other";
}
