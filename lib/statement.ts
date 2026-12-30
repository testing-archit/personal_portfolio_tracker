// Reads a CAMS + KFintech "Consolidated Account Statement" (the detailed kind). It runs in the
// browser, so the PDF and its password never leave the person's device.
import type { StatementFund } from "@/app/actions";

export type ParsedFund = StatementFund & { units: number; problem: string | null };
export type Parsed = { funds: ParsedFund[]; problem: string | null; /** The last day the statement covers, when it says. */ until: string | null };

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const NUMBER = String.raw`\(?-?[\d,]+\.\d+\)?`;
const DATE = String.raw`(\d{2})-([A-Za-z]{3})-(\d{4})`;
// Date, description, amount, units, price, unit balance.
const TRADE = new RegExp(`^${DATE}\\s+(.+?)\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})\\s+(${NUMBER})$`);
const CHARGE = new RegExp(`^${DATE}\\s+.*stamp duty.*?\\s(${NUMBER})$`, "i");

const toNumber = (value: string) => (/^\(|^-/.test(value) ? -1 : 1) * Number(value.replace(/[(),-]/g, ""));
const toDate = (day: string, month: string, year: string) => `${year}-${String(MONTHS.indexOf(month.toLowerCase()) + 1).padStart(2, "0")}-${day}`;

type Folio = { isin: string; name: string; opening: number; closing: number | null; lots: { date: string; amount: number; units: number }[]; sales: { date: string; units: number; price: number }[]; odd: boolean };

export function parseStatement(lines: string[]): Parsed {
  const folios: Folio[] = [];
  const period = lines.slice(0, 60).join(" ").match(new RegExp(`${DATE}\\s+to\\s+${DATE}`, "i"));
  const until = period ? toDate(period[4], period[5], period[6]) : null;
  let heading: string[] = [];
  let folio: Folio | null = null;
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, " ").trim();
    const opening = line.match(new RegExp(`Opening Unit Balance:?\\s*(${NUMBER})`, "i"));
    if (opening) {
      // The ISIN can be split over two lines of the heading.
      const joined = heading.slice(-6).join(" ");
      const isin = joined.replace(/\s/g, "").match(/ISIN:?(INF[A-Z0-9]{9})/i)?.[1]?.toUpperCase() ?? "";
      const title = heading.findLast((part) => /ISIN/i.test(part)) ?? "";
      const name = title.replace(/\(?\s*-?\s*ISIN.*$/i, "").replace(/^[A-Z0-9]{2,12}\s*-\s*/, "").replace(/\((non-)?demat\)/i, "").replace(/[\s-]+$/, "").trim();
      folio = { isin, name: name || "Unnamed fund", opening: toNumber(opening[1]), closing: null, lots: [], sales: [], odd: false };
      folios.push(folio);
      heading = [];
      continue;
    }
    const closing = line.match(new RegExp(`Closing Unit Balance:?\\s*(${NUMBER})`, "i"));
    if (closing && folio) {
      folio.closing = toNumber(closing[1]);
      folio = null;
      continue;
    }
    if (!folio) {
      heading.push(line);
      continue;
    }
    const trade = line.match(TRADE);
    if (trade) {
      const [, day, month, year, , amountText, unitsText, priceText] = trade;
      const amount = toNumber(amountText);
      const units = toNumber(unitsText);
      if (units > 0) folio.lots.push({ date: toDate(day, month, year), amount, units });
      else {
        const held = folio.lots.reduce((sum, lot) => sum + lot.units, 0) - folio.sales.reduce((sum, sale) => sum + sale.units, 0);
        if (-units > held + 0.0005) folio.odd = true;
        else if (units < 0) folio.sales.push({ date: toDate(day, month, year), units: -units, price: toNumber(priceText) });
      }
      continue;
    }
    const charge = line.match(CHARGE);
    const last = folio.lots.at(-1);
    if (charge && last && last.date === toDate(charge[1], charge[2], charge[3])) last.amount += toNumber(charge[4]);
  }

  const byIsin = new Map<string, ParsedFund>();
  for (const item of folios) {
    if (item.closing !== null && item.closing < 0.0005) continue; // Fully sold.
    const units = item.lots.reduce((sum, lot) => sum + lot.units, 0) - item.sales.reduce((sum, sale) => sum + sale.units, 0);
    // The statement's own closing balance is the check that every line was read correctly.
    const problem = !item.isin ? "The statement doesn't show its ISIN."
      : item.opening > 0.0005 ? "You bought some before this statement begins. Request one that starts earlier."
      : item.odd || item.closing === null || Math.abs(units - item.closing) > 0.002 || item.lots.some((lot) => lot.amount <= 0) || item.sales.some((sale) => sale.price <= 0) ? "Its transactions don't add up to its closing balance."
      : null;
    const key = item.isin || `${item.name}${byIsin.size}`;
    const known = byIsin.get(key);
    byIsin.set(key, {
      isin: item.isin,
      name: known?.name ?? item.name,
      units: (known?.units ?? 0) + (item.closing ?? units),
      purchases: [...(known?.purchases ?? []), ...item.lots].sort((a, b) => a.date.localeCompare(b.date)),
      sales: [...(known?.sales ?? []), ...item.sales].sort((a, b) => a.date.localeCompare(b.date)),
      problem: known?.problem ?? problem,
    });
  }
  const funds = [...byIsin.values()];
  return { funds, until, problem: funds.length ? null : folios.length ? "Every fund in this statement has been fully sold." : "No transactions found. Request the detailed statement, not the summary." };
}

export class WrongPassword extends Error {}

export async function readStatement(file: File, password: string): Promise<Parsed> {
  const { getDocumentProxy } = await import("unpdf");
  let pdf;
  try {
    pdf = await getDocumentProxy(new Uint8Array(await file.arrayBuffer()), { password });
  } catch (error) {
    if (error instanceof Error && error.name === "PasswordException") throw new WrongPassword();
    throw error;
  }
  const lines: string[] = [];
  for (let number = 1; number <= pdf.numPages; number++) {
    const { items } = await (await pdf.getPage(number)).getTextContent();
    // Text arrives in pieces; pieces at the same height make up a line.
    const pieces = items.flatMap((item) => ("str" in item && item.str.trim() ? [{ x: item.transform[4] as number, y: item.transform[5] as number, text: item.str }] : [])).sort((a, b) => b.y - a.y || a.x - b.x);
    let row: typeof pieces = [];
    const flush = () => { if (row.length) lines.push(row.sort((a, b) => a.x - b.x).map((piece) => piece.text).join(" ")); row = []; };
    for (const piece of pieces) {
      if (row.length && Math.abs(row[0].y - piece.y) > 2.5) flush();
      row.push(piece);
    }
    flush();
  }
  return parseStatement(lines);
}
