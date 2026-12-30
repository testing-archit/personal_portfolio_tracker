"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { addMonths, indiaDate } from "@/lib/dates";
import { guessCategory, shortName } from "@/lib/fund-names";
import { amfiSchemes } from "@/lib/market";
import { createClient } from "@/lib/supabase/server";
import type { Fund, Kind } from "@/lib/types";

/** What the page needs to put removed purchases back. */
export type Removed = { kind: Kind; rows: Record<string, unknown>[] };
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
function readPurchase(form: FormData, kind: Kind) {
  const date = text(form, "purchase_date");
  if (date && !isDate(date)) return "Check the date.";
  if (date > indiaDate()) return "The date can't be in the future.";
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
  const purchase = readPurchase(form, kind);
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

export async function restorePurchases({ kind, rows }: Removed): Promise<Result> {
  const { supabase, userId } = await session();
  const fields = kind === "etf"
    ? ["id", "symbol", "exchange", "name", "short_name", "category", "quantity", "avg_price", "invested_amount", "purchase_date", "created_at"]
    : ["id", "scheme_code", "name", "short_name", "category", "invested_amount", "purchase_date", "units", "purchase_nav", "created_at"];
  const { error } = await supabase.from(table(kind)).insert(rows.map((row) => ({ ...Object.fromEntries(fields.map((field) => [field, row[field] ?? null])), user_id: userId })));
  return error ? failed("restorePurchases", error) : saved("Put back");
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

export type StatementFund = { isin: string; name: string; purchases: { date: string; amount: number; units: number }[] };

/** Replaces the purchases of each fund in a statement with the ones it lists. */
export async function importStatement(funds: StatementFund[]): Promise<Result> {
  const { supabase } = await session();
  const valid = funds.length > 0 && funds.length <= 200 && funds.every((fund) => fund.purchases.length > 0 && fund.purchases.length <= 2000 && fund.purchases.every((p) => isDate(p.date) && p.date <= indiaDate() && p.amount > 0 && p.units > 0));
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
  const { data, error } = await supabase.rpc("replace_fund_purchases", { purchases: rows });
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

export async function finishTelegram(): Promise<Result> {
  const { supabase, userId } = await session();
  try {
    const { data: link } = await supabase.from("telegram_links").select("code").eq("user_id", userId).maybeSingle();
    const updates = await telegram<{ message?: { text?: string; chat: { id: number; type: string } } }[]>("getUpdates");
    const chat = link && updates.findLast((update) => update.message?.text === `/start ${link.code}` && update.message.chat.type === "private")?.message?.chat;
    if (!chat) return { ok: false, message: "Telegram hasn't passed on your Start yet. Press Start in the chat, then try again." };
    const { error } = await supabase.from("telegram_links").update({ chat_id: chat.id }).eq("user_id", userId);
    if (error) return failed("finishTelegram", error);
    await telegram("sendMessage", { chat_id: chat.id, text: "Connected. You'll get a short summary here once each day's NAVs are in." });
    return saved("Evening summary is on");
  } catch (error) {
    console.error(error instanceof Error ? error.message : "finishTelegram failed");
    return { ok: false, message: "Telegram isn't answering. Try again in a minute." };
  }
}

export async function stopTelegram(): Promise<Result> {
  const { supabase, userId } = await session();
  const { error } = await supabase.from("telegram_links").delete().eq("user_id", userId);
  return error ? failed("stopTelegram", error) : saved("Evening summary is off");
}
