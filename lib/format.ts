export const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});

// NAVs and unit prices, where the paise matter.
export const inrExact = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** The sign of a number once it's rounded for showing: a change too small to see is neither up nor down. */
const shownSign = (value: number, digits: number) => (Number(Math.abs(value).toFixed(digits)) === 0 ? 0 : Math.sign(value));
const SIGNS = { "1": "+", "0": "", "-1": "−" } as Record<string, string>;

/** The colour class for a gain, a loss or no change. `digits` is how many decimals are shown beside it. */
export const tone = (value: number, digits = 2) => (["down", "flat", "up"] as const)[shownSign(value, digits) + 1];

export const signedInr = (value: number) => `${SIGNS[shownSign(value, 0)]}${inr.format(Math.abs(value))}`;

export const signedPercent = (value: number, digits = 2) => `${SIGNS[shownSign(value, digits)]}${Math.abs(value).toFixed(digits)}%`;

/** Who's ahead, by how much. Closer than a tenth of a percent counts as level. */
export function against(own: number, index: number) {
  const gap = own - index;
  const side = tone(gap, 1);
  return { side, text: side === "flat" ? "Level" : `${Math.abs(gap).toFixed(1)}% ${side === "up" ? "ahead" : "behind"}` };
}

/** ₹8.5K, ₹5L, ₹1.2Cr. */
export function compactInr(value: number) {
  // The limits sit just below each unit, so 99,960 is ₹1L and not ₹100K.
  const amount = Math.abs(value);
  const [size, unit] = amount >= 9_995_000 ? [1e7, "Cr"] : amount >= 99_950 ? [1e5, "L"] : amount >= 999.5 ? [1e3, "K"] : [1, ""];
  return `${value < 0 ? "−" : ""}₹${Number((amount / size).toFixed(1))}${unit}`;
}

// Written out because browsers disagree with the server on short names ("Sep" or "Sept"),
// which makes React throw away the page it was sent.
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function shortDate(date: string) {
  return `${Number(date.slice(8, 10))} ${MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3)}`;
}

export function friendlyDate(date: string) {
  return `${shortDate(date)} ${date.slice(0, 4)}`;
}
