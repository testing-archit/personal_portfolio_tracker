// One colour per category, the same everywhere it appears. None is green or red: those
// only ever mean gain and loss.
const COLORS: Record<string, string> = {
  "Large Cap": "#ec6fb0", "Mid Cap": "#9a82f7", "Small Cap": "#4c8dff", "Flexi Cap": "#25b5d3", Index: "#7c9cf0",
  "Gold ETF": "#f0b429", Debt: "#8a97ab", Hybrid: "#f08a4b", Shares: "#c792ea", Other: "#b9a48c",
};

export function categoryColor(category: string) {
  return COLORS[category] ?? COLORS.Other;
}

/** For drawn pictures, which take plain colours. */
export const categoryHex = categoryColor;
