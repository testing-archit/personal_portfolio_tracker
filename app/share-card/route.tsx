/** @jsxImportSource react */
import { ImageResponse } from "next/og";
import { APP_BY, APP_NAME } from "@/lib/brand";
import { addDays, indiaDate } from "@/lib/dates";
import { signedPercent } from "@/lib/format";
import { periodMove } from "@/lib/insights";
import { loadPortfolio } from "@/lib/load";
import { NIFTY } from "@/lib/market";
import { categoryHex } from "@/lib/palette";
import { Brand, fonts } from "@/lib/picture";
import { getDailyMovement, getSeries, priceOn } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** A picture to share. Percentages only: no amounts, no fund names. */
export async function GET(request: Request) {
  const asked = new URL(request.url).searchParams.get("period");
  const portfolio = await loadPortfolio(await createClient());
  if (!portfolio?.holdings.length) return new Response("Nothing to share yet", { status: 404 });
  const { holdings, all, prices, start } = portfolio;
  const today = indiaDate();
  // January's yearly card is of the year that just ended, like the recap.
  const january = today.slice(5, 7) === "01";
  const end = asked === "year" && january ? `${Number(today.slice(0, 4)) - 1}-12-31` : today;
  const series = getSeries(all, prices, start).filter((point) => point.date <= end);
  if (series.length < 2) return new Response("Nothing to share yet", { status: 404 });
  const from = asked === "week" ? addDays(series.at(-1)!.date, -7) : asked === "year" ? `${Number(today.slice(0, 4)) - (january ? 2 : 1)}-12-31` : start;
  const move = periodMove(getDailyMovement(series), from);
  if (!move) return new Response("Nothing to share yet", { status: 404 });
  const nifty = prices.get(NIFTY) ?? [];
  const [then, now] = [priceOn(nifty, from > start ? from : start), priceOn(nifty, end)];
  const total = holdings.reduce((sum, holding) => sum + holding.currentValue, 0);
  const mix = [...Map.groupBy(holdings, (holding) => holding.category)].map(([name, items]) => ({ name, share: (items.reduce((sum, item) => sum + item.currentValue, 0) / total) * 100 })).sort((a, b) => b.share - a.share);
  const tone = (value: number) => (value >= 0 ? "#34d399" : "#ff6b70");
  const compare = then && now ? (now / then - 1) * 100 : null;
  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: 80, background: "#0e1116", color: "#eceef2", fontFamily: "Onest, Rupee", fontSize: 38 }}>
      <div style={{ display: "flex", alignItems: "center", fontSize: 46, fontWeight: 700 }}><Brand size={76} />{APP_NAME}</div>
      <span style={{ marginTop: 130, color: "#a3abba", fontSize: 44 }}>{asked === "week" ? "My week" : asked === "year" ? "My year" : "Since I started"}</span>
      <span style={{ fontSize: 200, fontWeight: 700, letterSpacing: -8, color: tone(move.percent) }}>{signedPercent(move.percent, 1)}</span>
      {compare !== null ? <span style={{ color: "#a3abba" }}>Nifty 50 {signedPercent(compare, 1)}</span> : null}
      <div style={{ display: "flex", width: "100%", height: 34, marginTop: 120, borderRadius: 17, overflow: "hidden" }}>{mix.map((part) => <div key={part.name} style={{ width: `${part.share}%`, height: 34, background: categoryHex(part.name) }} />)}</div>
      <div style={{ display: "flex", flexWrap: "wrap", marginTop: 30 }}>{mix.slice(0, 6).map((part) => <div key={part.name} style={{ display: "flex", alignItems: "center", width: "50%", marginBottom: 18 }}><div style={{ width: 24, height: 24, marginRight: 18, borderRadius: 7, background: categoryHex(part.name) }} />{part.name}<span style={{ marginLeft: 16, color: "#a3abba" }}>{part.share.toFixed(0)}%</span></div>)}</div>
      <span style={{ marginTop: "auto", color: "#a3abba", fontSize: 30 }}>{APP_NAME} {APP_BY}</span>
    </div>,
    { width: 1080, height: 1350, fonts: await fonts, headers: { "cache-control": "no-store" } },
  );
}
