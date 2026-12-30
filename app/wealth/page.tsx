import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Assets, type Valued } from "@/components/assets";
import { Header } from "@/components/header";
import { Records } from "@/components/records";
import { Rolling } from "@/components/rolling";
import { LeaveShare, Sharing } from "@/components/sharing";
import { Unavailable } from "@/components/unavailable";
import { indiaDate } from "@/lib/dates";
import { loadFamily } from "@/lib/family";
import { inr, signedInr, signedPercent, tone } from "@/lib/format";
import { loadPortfolio } from "@/lib/load";
import { goldGram } from "@/lib/market";
import { createClient } from "@/lib/supabase/server";
import type { Asset, KeptRecord, Share } from "@/lib/types";
import { assetValue, KINDS, loanEnds } from "@/lib/wealth";
import { paidFor } from "@/lib/totals";
import { CardHead } from "@/components/card-head";

export const dynamic = "force-dynamic";
export const metadata = { title: "Net worth" };

export default async function WealthPage() {
  const supabase = await createClient();
  const [portfolio, family, assets, records, shares, { data: auth }] = await Promise.all([
    loadPortfolio(supabase),
    loadFamily(supabase),
    supabase.from("assets").select("*").order("created_at"),
    supabase.from("records").select("id,title,reference,nominee,note").order("title"),
    supabase.from("share_links").select("id,user_id,kind,owner_name,viewer_id,viewer_name,expires_at,created_at").order("created_at"),
    supabase.auth.getClaims(),
  ]);
  if (!portfolio || assets.error) return <Unavailable />;
  const today = indiaDate();
  const owned = assets.data as Asset[];
  const gram = owned.some((asset) => asset.kind === "gold") ? await goldGram(supabase) : null;
  const valued: Valued[] = owned.map((asset) => ({ ...asset, value: assetValue(asset, today, gram), ends: asset.kind === "loan" ? loanEnds(asset) : null }));
  const funds = portfolio.holdings.reduce((sum, holding) => sum + (holding.category === "Shares" ? 0 : holding.currentValue), 0);
  const stocks = portfolio.holdings.reduce((sum, holding) => sum + (holding.category === "Shares" ? holding.currentValue : 0), 0);
  const parts = [
    { name: "Funds and ETFs", value: funds, color: "#4c8dff" }, { name: "Shares", value: stocks, color: "#ec6fb0" },
    ...Object.entries(KINDS).filter(([kind]) => kind !== "loan").map(([kind, item]) => ({ name: item.name, color: item.color, value: valued.filter((asset) => asset.kind === kind).reduce((sum, asset) => sum + (asset.value ?? 0), 0) })),
  ].filter((part) => part.value > 0).sort((a, b) => b.value - a.value);
  const have = parts.reduce((sum, part) => sum + part.value, 0);
  const owe = valued.reduce((sum, asset) => sum + (asset.kind === "loan" ? (asset.value ?? 0) : 0), 0);
  const invested = paidFor(portfolio.holdings);
  const members = [{ id: null, name: "You", value: funds + stocks, invested }, ...family];
  const together = members.reduce((sum, member) => sum + member.value, 0);
  const paid = members.reduce((sum, member) => sum + member.invested, 0);
  const live = ((shares.data ?? []) as Share[]).filter((share) => share.viewer_id || share.expires_at > new Date().toISOString());

  return (
    <main className="shell">
      <Header portfolio={portfolio} away="wealth" />
      <div className="wrap">
        <section className="card worth">
          <div><h1>Net worth</h1><p className="hero-value"><Rolling text={inr.format(have - owe)} /></p>{owe ? <p className="muted">You have <span className="money">{inr.format(have)}</span> and owe <span className="money">{inr.format(owe)}</span>.</p> : null}</div>
          {parts.length ? <div><div className="stack" aria-hidden="true">{parts.map((part) => <i key={part.name} style={{ flexGrow: part.value, background: part.color }} />)}</div>
            <ul className="legend">{parts.map((part) => <li key={part.name}><i style={{ background: part.color }} /><span>{part.name}</span><span className="money">{inr.format(part.value)}</span><strong>{((part.value / have) * 100).toFixed(0)}%</strong></li>)}</ul></div> : null}
        </section>
        <Assets assets={valued} today={today} />
        <div className="grid even">
          <section className="card">
            <CardHead title="Family" note={<>{family.length ? "Everyone who shares their portfolio with you." : "When someone in your family invites you, their portfolio appears here and is added up with yours."}</>} />
            {family.length ? <><p className="big money">{inr.format(together)}{paid ? <small className={tone((together / paid - 1) * 100)}> {signedPercent((together / paid - 1) * 100)}</small> : null}</p>
              <ul className="lines">{members.map((member) => <li key={member.id ?? "me"}><span className="grow"><strong>{member.name}</strong><small className={tone(member.value - member.invested, 0)}><span className="money">{signedInr(member.value - member.invested)}</span> {member.invested ? signedPercent((member.value / member.invested - 1) * 100) : ""}</small></span><strong className="money">{inr.format(member.value)}</strong>{member.id ? <><LeaveShare id={member.id} name={member.name} /><Link className="icon-button" href={`/family/${member.id}`} aria-label={`Open ${member.name}'s portfolio`}><ChevronRight size={17} /></Link></> : null}</li>)}</ul></> : null}
          </section>
          <Sharing shares={live} me={auth?.claims.sub ?? ""} />
        </div>
        <Records records={(records.data ?? []) as KeptRecord[]} />
      </div>
      <footer><p>{gram ? `Gold is valued at ${inr.format(gram)} a gram, the world price in rupees. Shops charge more because of import duty, tax and making charges.` : "Deposits and loans are worked out from their interest rates; check them against your statements now and then."}</p></footer>
    </main>
  );
}
