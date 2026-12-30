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

export function signedInr(value: number) {
  return `${value >= 0 ? "+" : "−"}${inr.format(Math.abs(value))}`;
}

export function signedPercent(value: number, digits = 2) {
  return `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(digits)}%`;
}

/** ₹8.5K, ₹5L, ₹1.2Cr. */
export function compactInr(value: number) {
  const [size, unit] = value >= 1e7 ? [1e7, "Cr"] : value >= 1e5 ? [1e5, "L"] : value >= 1e3 ? [1e3, "K"] : [1, ""];
  return `₹${Number((value / size).toFixed(1))}${unit}`;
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
