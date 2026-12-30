/** @jsxImportSource react */
import { timingSafeEqual } from "node:crypto";
import { ImageResponse } from "next/og";
import { amcLogo } from "@/lib/amc";
import { shortDate } from "@/lib/format";
import { Brand, file, fonts } from "@/lib/picture";

export const dynamic = "force-dynamic";

/** Everything arrives already worded by deploy/prices.py; `up` is true for a gain, false for a loss and null for neither. */
type Fact = { label: string; text: string; up?: boolean | null };
type Card = {
  title: string; logo?: string; date: string; big: string; pill?: { text: string; up: boolean | null }; note?: string; facts: Fact[];
  /** What the chart shows. `signed` values are gains: green above zero, red below it. */
  trend: { date: string; value: number }[]; measure?: string; signed?: boolean; rows: { name: string; text: string; small: string; up: boolean | null }[];
};

const INK = "#eceef2", SOFT = "#a3abba", UP = "#34d399", DOWN = "#ff6b70", RULE = "#262d38";
const CHART = { width: 960, height: 250 };
const tone = (up: boolean | null | undefined, plain = INK) => (up === true ? UP : up === false ? DOWN : plain);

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

/** Draws the Telegram bot's pictures. Only the server's own scripts can ask, proving it with the bot's token. */
export async function POST(request: Request) {
  const token = Buffer.from(process.env.TELEGRAM_BOT_TOKEN ?? "");
  const given = Buffer.from(request.headers.get("x-bot-token") ?? "");
  if (!token.length || given.length !== token.length || !timingSafeEqual(given, token)) return new Response("Not found", { status: 404 });

  const card = (await request.json()) as Card;
  const [logo, rows] = await Promise.all([card.logo ? logoOf(card.logo) : null, Promise.all(card.rows.slice(0, 15).map(async (row) => ({ ...row, logo: await logoOf(row.name) })))]);
  const values = card.trend.map((point) => point.value);
  // Gains keep zero in the picture, so it shows which side of it they're on.
  const [low, high] = card.signed ? [Math.min(0, ...values), Math.max(0, ...values)] : [Math.min(...values), Math.max(...values)];
  const charted = values.length > 2;
  const at = (value: number) => (high > low ? 14 + (1 - (value - low) / (high - low)) * (CHART.height - 60) : CHART.height / 2);
  const points = values.map((value, i) => `${((i / (values.length - 1)) * CHART.width).toFixed(1)} ${at(value).toFixed(1)}`);
  const floor = card.signed ? at(0) : CHART.height;
  const sides = card.signed ? [{ colour: UP, top: 0, bottom: floor }, { colour: DOWN, top: floor, bottom: CHART.height }] : [{ colour: tone(!charted || values.at(-1)! >= values[0]), top: 0, bottom: CHART.height }];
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
          <span style={{ padding: "8px 22px", borderRadius: 40, background: card.pill.up === null ? RULE : card.pill.up ? "#12352b" : "#3d1d22", color: tone(card.pill.up), fontSize: 36, fontWeight: 700 }}>{card.pill.text}</span>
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
            <defs>{sides.map(({ top, bottom }, i) => <clipPath key={i} id={`side${i}`}><rect x="0" y={top} width={CHART.width} height={bottom - top} /></clipPath>)}</defs>
            {card.signed ? <path d={`M0 ${floor}H${CHART.width}`} stroke={SOFT} strokeWidth="2" strokeDasharray="8 8" /> : null}
            {sides.map(({ colour }, i) => (
              <g key={i} clipPath={`url(#side${i})`}>
                <path d={`M${points.join("L")}L${CHART.width} ${floor}L0 ${floor}Z`} fill={colour} fillOpacity="0.16" />
                <path d={`M${points.join("L")}`} fill="none" stroke={colour} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
              </g>
            ))}
          </svg>
          <div style={{ display: "flex", justifyContent: "space-between", color: SOFT, fontSize: 26 }}><span>{shortDate(card.trend[0].date)}</span><span>{card.measure ?? ""}</span><span>{shortDate(card.trend.at(-1)!.date)}</span></div>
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
