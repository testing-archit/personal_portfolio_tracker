// Logos live in public/amc, so no page asks another site for them. Names are matched from the start.
const LOGOS = ["360", "abakkus", "aditya", "alphagrep", "ask", "axis", "bajaj", "bandhan", "baroda", "canara", "capitalmind", "carnelian", "choice", "dsp", "edelweiss", "franklin",
  "groww", "hdfc", "helios", "hsbc", "icici", "invesco", "iti", "jioblackrock", "jm", "kotak", "lic", "mahindra", "mirae", "monarch", "motilal", "navi", "nippon", "nj", "parag", "pgim",
  "quant", "quantum", "samco", "sbi", "shriram", "sundaram", "tata", "taurus", "trust", "unifi", "union", "uti", "whiteoak", "zerodha"];
const OTHER_NAMES: [RegExp, string][] = [[/^bank of india/, "bank"], [/^the wealth/, "wealth"], [/^jio ?blackrock/, "jioblackrock"], [/^white oak/, "whiteoak"], [/^trustmf/, "trust"], [/^templeton/, "franklin"], [/^ppfas/, "parag"], [/^bharat bond/, "edelweiss"], [/bees\b/, "nippon"]];

/** Path of the fund house's logo, or null when we don't have one. */
export function amcLogo(fund: string): string | null {
  const name = fund.toLowerCase().trim();
  const first = name.split(/[^a-z0-9]+/)[0];
  const logo = LOGOS.includes(first) ? first : OTHER_NAMES.find(([pattern]) => pattern.test(name))?.[1];
  return logo ? `/amc/${logo}.png` : null;
}
