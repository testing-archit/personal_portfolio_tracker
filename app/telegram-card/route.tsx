import { timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { amcLogo } from "@/lib/amc";
import { COIN, MARK } from "@/lib/brand";
import { shortDate } from "@/lib/format";

export const dynamic = "force-dynamic";

/** Everything arrives already worded by deploy/prices.py; `up` is true for a gain, false for a loss. */
type Fact = { label: string; text: string; up?: boolean | null };
type Card = {
  title: string; logo?: string; date: string; big: string; pill?: { text: string; up: boolean }; note?: string; facts: Fact[];
  trend: { date: string; value: number }[]; rows: { name: string; text: string; small: string; up: boolean | null }[];
};

const INK = "#eceef2", SOFT = "#a3abba", UP = "#34d399", DOWN = "#ff6b70", RULE = "#262d38";
const CHART = { width: 960, height: 250 };
const tone = (up: boolean | null | undefined, plain = INK) => (up === true ? UP : up === false ? DOWN : plain);
const file = (...path: string[]) => readFile(join(process.cwd(), ...path));

// Onest has no rupee sign, so that one character comes from Inter.
const fonts = Promise.all(([400, 700] as const).flatMap((weight) => ["Onest", "Rupee"].map(async (name) => ({ name, weight, style: "normal" as const, data: await file("assets/fonts", `${name}-${weight}.ttf`) }))));
fonts.catch(() => {}); // Reported when a card is asked for.

async function logoOf(fund: string) {
  const path = amcLogo(fund);
  const image = path ? await file("public", path).catch(() => null) : null;
  return image ? `data:image/png;base64,${image.toString("base64")}` : null;
}

function Logo({ image, name }: { image: string | null; name: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 64, height: 64, borderRadius: 16, overflow: "hidden", background: image ? "#fff" : RULE, fontWeight: 700 }}>
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text -- drawn into a picture, not a page */}
      {image ? <img src={image} width={64} height={64} style={{ objectFit: "contain" }} /> : name.slice(0, 1).toUpperCase()}
    </div>
  );
}

const Brand = () => (
  <svg width="64" height="64" viewBox="0 0 64 64" style={{ marginRight: 20 }}><rect width="64" height="64" rx="14.4" fill="#2450d3" /><path d={MARK} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /><circle cx="32" cy="18" r="7" fill={COIN} /></svg>
);

/** Draws the Telegram bot's pictures. Only the server's own scripts can ask, proving it with the bot's token. */
export async function POST(request: Request) {
  const token = Buffer.from(process.env.TELEGRAM_BOT_TOKEN ?? "");
  const given = Buffer.from(request.headers.get("x-bot-token") ?? "");
  if (!token.length || given.length !== token.length || !timingSafeEqual(given, token)) return new Response("Not found", { status: 404 });

  const card = (await request.json()) as Card;
  const [logo, rows] = await Promise.all([card.logo ? logoOf(card.logo) : null, Promise.all(card.rows.slice(0, 15).map(async (row) => ({ ...row, logo: await logoOf(row.name) })))]);
  const values = card.trend.map((point) => point.value);
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const charted = values.length > 2;
  const line = tone(!charted || values.at(-1)! >= values[0]);
  const points = values.map((value, i) => `${((i / (values.length - 1)) * CHART.width).toFixed(1)} ${(high > low ? 14 + (1 - (value - low) / (high - low)) * (CHART.height - 60) : CHART.height / 2).toFixed(1)}`);
  const factRows = Array.from({ length: Math.ceil(card.facts.length / 3) }, (_, i) => card.facts.slice(i * 3, i * 3 + 3));
  const height = 104 + 64 + 150 + (card.pill ? 64 : 0) + factRows.length * 112 + (charted ? CHART.height + 70 : 0) + (rows.length ? 32 + rows.length * 104 : 0);

  return new ImageResponse(
    <div style={{ display: "flex", flexDirection: "column", width: "100%", height: "100%", padding: "52px 60px", background: "#0e1116", color: INK, fontFamily: "Onest, Rupee", fontSize: 32 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 64 }}>
        <div style={{ display: "flex", alignItems: "center", fontSize: 40, fontWeight: 700, color: INK }}>{card.logo ? <div style={{ display: "flex", marginRight: 20 }}><Logo image={logo} name={card.title} /></div> : <Brand />}{card.title}</div>
        <span style={{ color: SOFT }}>{card.date}</span>
      </div>
      <span style={{ height: 124, marginTop: 18, fontSize: 96, fontWeight: 700, letterSpacing: -2 }}>{card.big}</span>
      {card.pill ? (
        <div style={{ display: "flex", alignItems: "center", height: 64 }}>
          <span style={{ padding: "8px 22px", borderRadius: 40, background: card.pill.up ? "#12352b" : "#3d1d22", color: tone(card.pill.up), fontSize: 36, fontWeight: 700 }}>{card.pill.text}</span>
          <span style={{ marginLeft: 20, color: SOFT }}>{card.note ?? ""}</span>
        </div>
      ) : null}
      {factRows.map((facts, i) => (
        <div key={i} style={{ display: "flex", height: 88, marginTop: 24 }}>
          {facts.map((fact) => <div key={fact.label} style={{ display: "flex", flexDirection: "column", width: 320 }}><span style={{ color: SOFT, fontSize: 27 }}>{fact.label}</span><span style={{ marginTop: 4, color: tone(fact.up), fontSize: 33, fontWeight: 700 }}>{fact.text}</span></div>)}
        </div>
      ))}
      {charted ? (
        <div style={{ display: "flex", flexDirection: "column", height: CHART.height + 46, marginTop: 24 }}>
          <svg width={CHART.width} height={CHART.height} viewBox={`0 0 ${CHART.width} ${CHART.height}`}>
            <defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor={line} stopOpacity="0.4" /><stop offset="1" stopColor={line} stopOpacity="0" /></linearGradient></defs>
            <path d={`M${points.join("L")}L${CHART.width} ${CHART.height}L0 ${CHART.height}Z`} fill="url(#fill)" />
            <path d={`M${points.join("L")}`} fill="none" stroke={line} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <div style={{ display: "flex", justifyContent: "space-between", color: SOFT, fontSize: 26 }}><span>{shortDate(card.trend[0].date)}</span><span>{shortDate(card.trend.at(-1)!.date)}</span></div>
        </div>
      ) : null}
      {rows.length ? (
        <div style={{ display: "flex", flexDirection: "column", marginTop: 28, borderRadius: 24, border: `2px solid ${RULE}`, background: "#161b22" }}>
          {rows.map((row, i) => (
            <div key={row.name} style={{ display: "flex", alignItems: "center", height: 104, padding: "0 28px", borderTop: i ? `2px solid ${RULE}` : "none" }}>
              <Logo image={row.logo} name={row.name} />
              <span style={{ flex: 1, margin: "0 24px", fontWeight: 700, overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{row.name}</span>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}><span style={{ fontWeight: 700 }}>{row.text}</span><span style={{ color: tone(row.up, SOFT), fontSize: 27 }}>{row.small}</span></div>
            </div>
          ))}
        </div>
      ) : null}
    </div>,
    { width: 1080, height, fonts: await fonts, headers: { "cache-control": "no-store" } },
  );
}
