"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addMonths, indiaDate } from "@/lib/dates";
import { loadPortfolio } from "@/lib/load";
import { guessCategory, shortName } from "@/lib/fund-names";
import { amfiSchemes } from "@/lib/market";
import { pushHost } from "@/lib/push";
import { createClient } from "@/lib/supabase/server";
import { buildHoldings } from "@/lib/portfolio";
import type { Etf, Fund, Kind, Sale, Settings } from "@/lib/types";

/** What the page needs to put removed purchases back. */
export type Removed = { kind: Kind; rows: Record<string, unknown>[]; sales?: Record<string, unknown>[] };
export type Result = { ok: boolean; message: string; undo?: Removed };

const FAILED: Result = { ok: false, message: "That didn't save. Try again in a minute." };
const table = (kind: Kind) => (kind === "etf" ? "etfs" : "funds");

async function session() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return { supabase, userId: data.claims.sub };
}

function saved(message: string, undo?: Removed): Result {
  revalidatePath("/", "layout");
  return { ok: true, message, undo };
}

function failed(what: string, error: { message: string }): Result {
  console.error(`${what}: ${error.message}`);
  return FAILED;
}

const text = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const number = (form: FormData, name: string) => (text(form, name) ? Number(text(form, name)) : null);
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** The fields shared by adding and editing one purchase, or what's wrong with them. */
function readPurchase(form: FormData, kind: Kind, future = false) {
  const date = text(form, "purchase_date");
  if (date && !isDate(date)) return "Check the date.";
  if (!future && date > indiaDate()) return "The date can't be in the future.";
  const amount = number(form, "invested_amount");
  const units = number(form, "units");
  const price = number(form, "price");
  if ([amount, units, price].some((value) => value !== null && !(value > 0))) return "Amounts, units and prices must be more than zero.";
  if (kind === "etf") {
    if (!units || !price) return "Enter the quantity and the price you paid.";
    return { purchase_date: date || null, quantity: units, avg_price: price, invested_amount: amount ?? Math.round(units * price * 100) / 100 };
  }
  if (!date || !amount) return "Enter the amount and the date you bought.";
  return { purchase_date: date, invested_amount: amount, units, purchase_nav: price };
}

export async function addPurchase(form: FormData): Promise<Result> {
  const { supabase, userId } = await session();
  const kind: Kind = text(form, "kind") === "etf" ? "etf" : "mutual_fund";
  const keep = kind === "mutual_fund" && Boolean(form.get("monthly") && form.get("keep"));
  const purchase = readPurchase(form, kind, keep);
  if (typeof purchase === "string") return { ok: false, message: purchase };
  const code = text(form, "code").toUpperCase();
  if (kind === "etf" ? !/^[A-Z0-9&_-]{1,24}$/.test(code) : !/^\d{1,9}$/.test(code)) return { ok: false, message: kind === "etf" ? "That doesn't look like an NSE symbol." : "Choose a fund first." };
  const name = text(form, "name").slice(0, 180);
  const base = { user_id: userId, name, short_name: text(form, "short_name").slice(0, 80) || shortName(name), category: text(form, "category"), ...(kind === "etf" ? { symbol: code, exchange: "NSE" } : { scheme_code: Number(code) }) };

  const rows: object[] = [{ ...base, ...purchase }];
  if (kind === "mutual_fund" && form.get("monthly")) {
    // One purchase a month up to today. Units are worked out from each month's NAV.
    const first = purchase.purchase_date!;
    for (let month = 1; month <= 480; month++) {
      const date = addMonths(first, month);
      if (date > indiaDate()) break;
      rows.push({ ...base, invested_amount: purchase.invested_amount, purchase_date: date, units: null, purchase_nav: null });
    }
    if (rows.length > 1) rows[0] = { ...rows[0], units: null, purchase_nav: null };
    if (keep) {
      // The server adds later instalments (deploy/prices.py); these are the ones already past.
      const past = rows.filter((row) => (row as { purchase_date: string }).purchase_date <= indiaDate());
      const { data: sip, error } = await supabase.from("sips").insert({ ...base, amount: purchase.invested_amount, start_date: first, last_added: past.length ? addMonths(first, past.length - 1) : null }).select("id").single();
      if (error) return failed("addSip", error);
      if (past.length) {
        const { error: problem } = await supabase.from("funds").insert(past.map((row) => ({ ...row, sip_id: sip.id })));
        if (problem) {
          await supabase.from("sips").delete().eq("id", sip.id);
          return failed("addSip purchases", problem);
        }
      }
      return saved(past.length ? `SIP added with ${past.length} past instalment${past.length === 1 ? "" : "s"}. The rest will be added each month.` : "SIP added. Each instalment will be added when its NAV is out.");
    }
  }
  const { error } = await supabase.from(table(kind)).insert(rows);
  return error ? failed("addPurchase", error) : saved(rows.length > 1 ? `${rows.length} monthly purchases added` : "Purchase added");
}

export async function updatePurchase(form: FormData): Promise<Result> {
  const { supabase } = await session();
  const kind: Kind = text(form, "kind") === "etf" ? "etf" : "mutual_fund";
  const purchase = readPurchase(form, kind);
  if (typeof purchase === "string") return { ok: false, message: purchase };
  const { data, error } = await supabase.from(table(kind)).update({ ...purchase, updated_at: new Date().toISOString() }).eq("id", text(form, "id")).select("id");
  if (error) return failed("updatePurchase", error);
  return data.length ? saved("Purchase saved") : { ok: false, message: "That purchase is no longer there. Refresh the page." };
}

export async function removePurchases(kind: Kind, ids: string[], what: string): Promise<Result> {
  const { supabase } = await session();
  const { data, error } = await supabase.from(table(kind)).delete().in("id", ids).select();
  return error ? failed("removePurchases", error) : saved(`${what} removed`, { kind, rows: data });
}

/** Everything recorded about one holding: purchases, including ones since sold, and sales. */
export async function removeHolding(kind: Kind, code: string, what: string): Promise<Result> {
  const { supabase } = await session();
  const { data: rows, error } = await supabase.from(table(kind)).delete().eq(kind === "etf" ? "symbol" : "scheme_code", code).select();
  if (error) return failed("removeHolding", error);
  const instrument = `${kind === "etf" ? "etf" : "mf"}:${code}`;
  const { data: sales } = await supabase.from("sales").delete().eq("instrument", instrument).select();
  if (kind === "mutual_fund") await supabase.from("sips").update({ paused: true }).eq("scheme_code", code);
  return saved(`${what} removed`, { kind, rows, sales: sales ?? [] });
}

/** Whether every recorded sale is covered by units bought on or before its date. */
function covered(funds: Fund[], etfs: Etf[], sales: Sale[], prices: Parameters<typeof buildHoldings>[2]) {
  const [holding] = buildHoldings(funds, etfs, prices, sales);
  const wanted = sales.reduce((sum, sale) => sum + sale.units, 0);
  const sold = holding?.sold.reduce((sum, item) => sum + item.units, 0) ?? 0;
  return wanted - sold < 0.001;
}

export async function addSale(form: FormData): Promise<Result> {
  const { supabase, userId } = await session();
  const instrument = text(form, "instrument");
  const date = text(form, "sale_date");
  const price = number(form, "price");
  if (!isDate(date) || date > indiaDate()) return { ok: false, message: "Check the date." };
  if (!price || !(price > 0)) return { ok: false, message: "Enter the price you sold at." };
  const portfolio = await loadPortfolio(supabase);
  const holding = portfolio?.all.find((item) => item.instrument === instrument);
  if (!portfolio || !holding) return { ok: false, message: "That holding isn't there any more. Refresh the page." };
  const units = form.get("everything") ? holding.purchases.reduce((sum, purchase) => sum + ((purchase.date ?? "") <= date ? (purchase.units ?? 0) : 0), 0) : number(form, "units");
  if (!units || !(units > 0)) return { ok: false, message: "Enter how many units you sold." };
  const own = (list: { scheme_code?: number; symbol?: string }[]) => list.filter((row) => (row.symbol ? `etf:${row.symbol}` : `mf:${row.scheme_code}`) === instrument);
  const [{ data: funds }, { data: etfs }] = await Promise.all([supabase.from("funds").select("*"), supabase.from("etfs").select("*")]);
  const sale = { instrument, sale_date: date, units: Math.floor(units * 1e6) / 1e6, price };
  if (!covered(own(funds ?? []) as Fund[], own(etfs ?? []) as Etf[], [...holding.sales, { ...sale, id: "new" }], portfolio.prices)) return { ok: false, message: "That's more units than you held on that date." };
  const { error } = await supabase.from("sales").insert({ ...sale, user_id: userId });
  return error ? failed("addSale", error) : saved("Sale recorded");
}

export async function removeSale(id: string): Promise<Result> {
  const { supabase } = await session();
  const { error } = await supabase.from("sales").delete().eq("id", id);
  return error ? failed("removeSale", error) : saved("Sale removed");
}

export async function changeSip(id: string, change: "pause" | "resume" | "remove"): Promise<Result> {
  const { supabase } = await session();
  if (change === "remove") {
    const { error } = await supabase.from("sips").delete().eq("id", id);
    return error ? failed("removeSip", error) : saved("SIP removed. The purchases it added are still there.");
  }
  // Months skipped while paused aren't added afterwards.
  const { error } = await supabase.from("sips").update(change === "pause" ? { paused: true } : { paused: false, last_added: indiaDate() }).eq("id", id);
  return error ? failed("changeSip", error) : saved(change === "pause" ? "SIP paused" : "SIP resumed");
}

export async function updateSip(form: FormData): Promise<Result> {
  const { supabase } = await session();
  const amount = number(form, "amount");
  const step = number(form, "step_up") ?? 0;
  const end = text(form, "end_date");
  if (!amount || !(amount > 0) || !(step >= 0 && step <= 100)) return { ok: false, message: "Check the amount and the yearly increase." };
  if (end && !isDate(end)) return { ok: false, message: "Check the end date." };
  const { error } = await supabase.from("sips").update({ amount, step_up: step, end_date: end || null }).eq("id", text(form, "id"));
  return error ? failed("updateSip", error) : saved("SIP saved");
}

export async function markSeen(): Promise<void> {
  const { supabase } = await session();
  const { error } = await supabase.from("notices").update({ seen_at: new Date().toISOString() }).is("seen_at", null);
  if (error) console.error(`markSeen: ${error.message}`);
}

export async function savePush(endpoint: string, keys: { p256dh: string; auth: string }): Promise<Result> {
  const { supabase, userId } = await session();
  if (!pushHost(endpoint) || !/^[\w-]{60,120}$/.test(keys.p256dh) || !/^[\w-]{16,40}$/.test(keys.auth)) return { ok: false, message: "This browser's notifications aren't supported yet." };
  const { error } = await supabase.from("push_subscriptions").upsert({ endpoint, user_id: userId, keys: { p256dh: keys.p256dh, auth: keys.auth } });
  return error ? failed("savePush", error) : { ok: true, message: "Notifications are on for this device" };
}

export async function stopPush(endpoint: string): Promise<Result> {
  const { supabase } = await session();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  return error ? failed("stopPush", error) : { ok: true, message: "Notifications are off for this device" };
}

/** Merges into the person's settings. */
export async function saveSettings(change: Settings): Promise<Result> {
  const { supabase, userId } = await session();
  const { data, error } = await supabase.from("settings").select("data").maybeSingle();
  if (error) return failed("saveSettings", error);
  const { error: problem } = await supabase.from("settings").upsert({ user_id: userId, data: { ...data?.data, ...change } });
  return problem ? failed("saveSettings", problem) : saved("Saved");
}

export async function restorePurchases({ kind, rows, sales = [] }: Removed): Promise<Result> {
  const { supabase, userId } = await session();
  const fields = kind === "etf"
    ? ["id", "symbol", "exchange", "name", "short_name", "category", "quantity", "avg_price", "invested_amount", "purchase_date", "created_at"]
    : ["id", "scheme_code", "name", "short_name", "category", "invested_amount", "purchase_date", "units", "purchase_nav", "created_at"];
  const { error } = await supabase.from(table(kind)).insert(rows.map((row) => ({ ...Object.fromEntries(fields.map((field) => [field, row[field] ?? null])), user_id: userId })));
  if (error) return failed("restorePurchases", error);
  const back = sales.length ? await supabase.from("sales").insert(sales.map((sale) => ({ ...sale, user_id: userId }))) : null;
  return back?.error ? failed("restorePurchases sales", back.error) : saved("Put back");
}

export async function addGoal(form: FormData): Promise<Result> {
  const { supabase, userId } = await session();
  const amount = number(form, "target_amount");
  const date = text(form, "target_date");
  const name = text(form, "name").slice(0, 60);
  if (!name || !amount || !(amount > 0)) return { ok: false, message: "Enter a name and an amount." };
  if (!isDate(date) || date <= indiaDate()) return { ok: false, message: "Choose a date in the future." };
  const { error } = await supabase.from("goals").insert({ user_id: userId, name, target_amount: amount, target_date: date });
  return error ? failed("addGoal", error) : saved("Goal added");
}

export async function removeGoal(id: string): Promise<Result> {
  const { supabase } = await session();
  const { error } = await supabase.from("goals").delete().eq("id", id);
  return error ? failed("removeGoal", error) : saved("Goal removed");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export type SchemeMatch = { code: number; name: string };

/** Finds AMFI schemes by name, so nobody has to look up a scheme code. */
export async function searchSchemes(query: string): Promise<SchemeMatch[]> {
  await session();
  const wanted = query.trim().slice(0, 80);
  if (wanted.length < 3) return [];
  const response = await fetch(`https://api.mfapi.in/mf/search?q=${encodeURIComponent(wanted)}`, { cache: "no-store", signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error("Scheme search is unavailable.");
  const matches = (await response.json()) as { schemeCode: number; schemeName: string }[];
  // Growth plans first: payout and reinvestment options are rarely what people hold.
  const rank = (name: string) => (/growth/i.test(name) ? 0 : 1) + (/idcw|dividend|bonus/i.test(name) ? 2 : 0);
  return matches
    .map((match) => ({ code: match.schemeCode, name: match.schemeName }))
    .sort((a, b) => rank(a.name) - rank(b.name))
    .slice(0, 12);
}

export type StatementFund = { isin: string; name: string; purchases: { date: string; amount: number; units: number }[]; sales: { date: string; units: number; price: number }[] };

/** Replaces the purchases of each fund in a statement with the ones it lists. */
export async function importStatement(funds: StatementFund[]): Promise<Result> {
  const { supabase } = await session();
  const valid = funds.length > 0 && funds.length <= 200 && funds.every((fund) => fund.purchases.length > 0 && fund.purchases.length <= 2000 && fund.purchases.every((p) => isDate(p.date) && p.date <= indiaDate() && p.amount > 0 && p.units > 0) && fund.sales.length <= 2000 && fund.sales.every((s) => isDate(s.date) && s.units > 0 && s.price > 0));
  if (!valid) return { ok: false, message: "There's nothing in that statement to import." };
  let schemes;
  try {
    schemes = await amfiSchemes();
  } catch (error) {
    console.error("importStatement: AMFI list", error instanceof Error ? error.message : "");
    return { ok: false, message: "The AMFI fund list isn't answering, so nothing was changed. Try again in a few minutes." };
  }
  const byIsin = new Map(schemes.flatMap((scheme) => scheme.isins.map((isin) => [isin, scheme] as const)));
  const missing = funds.filter((fund) => !byIsin.has(fund.isin));
  if (missing.length) return { ok: false, message: `Nothing was changed: AMFI doesn't list ${missing[0].name}. Untick it and import again.` };
  const { data: own } = await supabase.from("funds").select("scheme_code,name,short_name,category");
  const rows = funds.flatMap((fund) => {
    const scheme = byIsin.get(fund.isin)!;
    const known = (own as Pick<Fund, "scheme_code" | "name" | "short_name" | "category">[] | null)?.find((row) => row.scheme_code === scheme.code);
    const label = known ?? { name: scheme.name.slice(0, 180), short_name: shortName(scheme.name), category: guessCategory(scheme.name) };
    return fund.purchases.map((purchase) => ({ scheme_code: scheme.code, name: label.name, short_name: label.short_name, category: label.category, invested_amount: Math.round(purchase.amount * 100) / 100, purchase_date: purchase.date, units: purchase.units, purchase_nav: Math.round((purchase.amount / purchase.units) * 10000) / 10000 }));
  });
  const sold = funds.flatMap((fund) => fund.sales.map((sale) => ({ instrument: `mf:${byIsin.get(fund.isin)!.code}`, sale_date: sale.date, units: sale.units, price: sale.price })));
  const { data, error } = await supabase.rpc("import_statement", { purchases: rows, sold });
  return error ? failed("importStatement", error) : saved(`Imported ${data} purchase${data === 1 ? "" : "s"} in ${funds.length} fund${funds.length === 1 ? "" : "s"}`);
}

async function telegram<T>(method: string, body: object = {}): Promise<T> {
  // Errors never include the address: it holds the bot's token.
  const response = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(8000) }).catch(() => null);
  const reply = await response?.json().catch(() => null);
  if (!reply?.ok) throw new Error(`Telegram ${method} failed (${response?.status ?? "no answer"})`);
  return reply.result;
}

/** Gives a link that opens the bot with a code only this user has. */
export async function startTelegram(): Promise<{ link: string } | null> {
  const { supabase, userId } = await session();
  try {
    const bot = await telegram<{ username: string }>("getMe");
    const code = randomBytes(18).toString("base64url");
    const { error } = await supabase.from("telegram_links").upsert({ user_id: userId, code, chat_id: null, last_sent: null });
    if (error) throw new Error(error.message);
    return { link: `https://t.me/${bot.username}?start=${code}` };
  } catch (error) {
    console.error(error instanceof Error ? error.message : "startTelegram failed");
    return null;
  }
}

/** The bot itself (deploy/bot.py) saves the chat when Start is pressed; this only checks that it has. */
export async function finishTelegram(): Promise<Result> {
  const { supabase, userId } = await session();
  const { data, error } = await supabase.from("telegram_links").select("chat_id").eq("user_id", userId).maybeSingle();
  if (error) return failed("finishTelegram", error);
  return data?.chat_id ? saved("Telegram is connected") : { ok: false, message: "Telegram hasn't passed on your Start yet. Press Start in the chat, then try again." };
}

export async function stopTelegram(): Promise<Result> {
  const { supabase, userId } = await session();
  const { error } = await supabase.from("telegram_links").delete().eq("user_id", userId);
  return error ? failed("stopTelegram", error) : saved("Evening summary is off");
}
