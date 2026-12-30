import { Check, TriangleAlert } from "lucide-react";
import { AgainstSafe } from "@/components/against-safe";
import { Term } from "@/components/term";
import { crashTest } from "@/lib/crash";
import { daysBetween } from "@/lib/dates";
import { loadFacts } from "@/lib/details";
import { friendlyDate, inr, shortDate, signedInr, signedPercent, tone } from "@/lib/format";
import { healthCheck, loadInside, lookThrough, overlaps } from "@/lib/inside";
import { loadInflation } from "@/lib/rates";
import { createClient } from "@/lib/supabase/server";
import { sameMoney } from "@/lib/insights";
import type { Holding } from "@/lib/types";
import { worth } from "@/lib/totals";
import { Fold } from "@/components/fold";

// Fixed order, so a sector keeps its colour. None is green or red.
const SECTOR_COLORS = ["#4c8dff", "#ec6fb0", "#25b5d3", "#f0b429", "#9a82f7", "#f08a4b", "#7c9cf0", "#b9a48c"];

/** The mix from 1 at the start: red while it's below that, green once it's above. */
function CrashLine({ values }: { values: number[] }) {
  const [low, high] = [Math.min(...values), Math.max(...values)];
  const y = (value: number) => 6 + (1 - (value - low) / (high - low || 1)) * 78;
  const start = y(1);
  const path = values.map((value, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * 400).toFixed(1)} ${y(value).toFixed(1)}`).join("");
  return (
    <svg className="crash-line" viewBox="0 0 400 90" preserveAspectRatio="none" aria-hidden="true">
      <clipPath id="crash-up"><rect width="400" height={start} /></clipPath><clipPath id="crash-down"><rect y={start} width="400" height="90" /></clipPath>
      <path d={`M0 ${start}H400`} className="zero" vectorEffect="non-scaling-stroke" />
      {(["up", "down"] as const).map((side) => <g key={side} className={side} clipPath={`url(#crash-${side})`}><path d={path} className="edge" vectorEffect="non-scaling-stroke" /></g>)}
    </svg>
  );
}

/** Everything that needs a look inside the funds. Arrives after the rest of the page. */
export async function Xray({ holdings, all, today }: { holdings: Holding[]; all: Holding[]; today: string }) {
  const supabase = await createClient();
  const [inside, facts, crash, inflation] = await Promise.all([loadInside(supabase, holdings), loadFacts(supabase, holdings.map((holding) => holding.instrument)), crashTest(supabase, holdings), loadInflation(supabase)]);
  const total = worth(holdings);
  const look = lookThrough(holdings, inside);
  const pairs = overlaps(holdings, inside);
  const checks = healthCheck(holdings, facts, pairs, look);
  const fees = holdings.flatMap((holding) => { const fee = facts.get(holding.instrument)?.fee; return fee ? [{ holding, fee, yearly: (holding.currentValue * fee) / 100 }] : []; }).sort((a, b) => b.yearly - a.yearly);
  const yearly = fees.reduce((sum, item) => sum + item.yearly, 0);
  // Ten years of fees at 12% growth before fees, against the same money with none.
  const decade = fees.reduce((sum, { holding, fee }) => sum + holding.currentValue * (Math.pow(1.12, 10) - Math.pow(1.12 * (1 - fee / 100), 10)), 0);
  const most = look.companies[0]?.percent ?? 1;
  const when = [...inside.values()].flatMap((data) => data.date ?? []).sort()[0];
  const sectors = look.sectors.slice(0, 7);
  const rest = look.sectors.slice(7).reduce((sum, sector) => sum + sector.percent, 0);

  return (
    <>
      <Fold title="Health check" note={`${checks.filter((check) => check.good).length} of ${checks.length} checks look fine`}>
        <ul className="checks">{checks.map((check) => <li key={check.title} className={check.good ? "" : "warn"}>{check.good ? <Check size={16} /> : <TriangleAlert size={16} />}<div><strong>{check.title}</strong><p>{check.text}</p></div></li>)}</ul>
        <p className="hint">These are rules of thumb, not advice.</p>
      </Fold>
      {look.companies.length ? (
        <Fold title="What you really own" note={`${look.companies[0].name} is the largest`} value={`${most.toFixed(1)}%`}>
          <p className="hint">{look.covered > 99 ? "Every fund opened up" : `${look.covered.toFixed(0)}% of your money opened up`}{when ? `, from holdings published for ${friendlyDate(when)}` : ""}. <Term word="lookthrough">What this means</Term></p>
          <div className="look">
            <ul className="company-bars">{look.companies.slice(0, 10).map((company, i) => <li key={company.name} style={{ "--i": i } as React.CSSProperties}><p><span>{company.name}</span><b>{company.percent.toFixed(1)}%</b></p><div className="bar-line"><i style={{ width: `${(company.percent / most) * 100}%` }} /></div><small><span className="money">{inr.format(company.amount)}</span> through {company.funds.length === 1 ? company.funds[0] : `${company.funds.length} holdings`}</small></li>)}</ul>
            <div className="sectors"><h3>Sectors</h3><div className="stack">{sectors.map((sector, i) => <i key={sector.name} style={{ flexGrow: sector.percent, background: SECTOR_COLORS[i] }} />)}{rest > 0.5 ? <i style={{ flexGrow: rest, background: SECTOR_COLORS[7] }} /> : null}</div>
              <ul className="legend">{sectors.map((sector, i) => <li key={sector.name}><i style={{ background: SECTOR_COLORS[i] }} /><span>{sector.name}</span><span className="money">{inr.format(sector.amount)}</span><strong>{sector.percent.toFixed(0)}%</strong></li>)}{rest > 0.5 ? <li><i style={{ background: SECTOR_COLORS[7] }} /><span>Others</span><span /><strong>{rest.toFixed(0)}%</strong></li> : null}</ul></div>
          </div>
        </Fold>
      ) : null}
      {pairs.length ? (
        <Fold title="Fund overlap" note="The most alike pair" value={`${Math.max(...pairs.map((pair) => pair.percent)).toFixed(0)}%`}>
          <p className="hint">How much of each pair is the same shares. <Term word="overlap">What this means</Term></p>
          <ul className="pairs">{pairs.slice(0, 8).map((pair) => (
            <li key={pair.a + pair.b}><details><summary><span className="venn" aria-hidden="true"><i /><i style={{ marginLeft: `${-6 - pair.percent * 0.2}px` }} /></span><span className="grow">{pair.a} and {pair.b}</span><strong>{pair.percent.toFixed(0)}%</strong></summary>
              {pair.common.length ? <table><thead><tr><th>Company</th><th>{pair.a}</th><th>{pair.b}</th></tr></thead><tbody>{pair.common.slice(0, 8).map((share) => <tr key={share.name}><td>{share.name}</td><td>{share.a.toFixed(1)}%</td><td>{share.b.toFixed(1)}%</td></tr>)}</tbody></table> : <p className="hint">They have no company in common.</p>}</details></li>
          ))}</ul>
        </Fold>
      ) : null}
        {fees.length ? (
          <Fold title="What the funds charge you" note="Every year, taken out of the NAV" value={<span className="money">{inr.format(yearly)}</span>}>
            <p className="hint">It never shows up as a bill. <Term word="expense">What this means</Term></p>
            <ul className="lines tight">{fees.map((item) => <li key={item.holding.id}><span className="grow">{item.holding.short_name}</span><span className="muted">{item.fee}%</span><strong className="money">{inr.format(item.yearly)}</strong></li>)}</ul>
            <p className="hint">Over 10 years at 12% growth, fees at this level would cost about <span className="money">{inr.format(decade)}</span> on today&apos;s money.</p>
          </Fold>
        ) : null}
        {crash ? (
          <Fold title="If March 2020 happened again" note={tone(crash.percent, 0) === "flat" ? "Your mix would barely move" : `Your mix would ${crash.percent < 0 ? "fall" : "rise"} ${Math.abs(crash.percent).toFixed(0)}%`} value={<span className={`money ${tone(crash.percent, 0)}`}>{signedInr((total * crash.percent) / 100)}</span>}>
            <p className="hint">Your mix, taken through the crash from {shortDate("2020-01-14")} to {shortDate("2020-03-23")} 2020.</p>
            <CrashLine values={crash.line.map((point) => point.value)} />
            <ul className="lines tight">{crash.parts.map((part) => <li key={part.name}><span className="grow">{part.name}</span><span className={tone(part.percent, 0)}>{signedPercent(part.percent, 0)}</span></li>)}</ul>
            <p className="hint">{crash.percent >= 0 ? "It ended the crash no lower than it began." : crash.recovered ? `The same mix was back where it started by ${friendlyDate(crash.recovered)}, ${Math.round(daysBetween("2020-03-23", crash.recovered) / 30.44)} months after the bottom.` : "The same mix hadn't recovered by the end of 2021."} An index stands in for each type of fund.</p>
          </Fold>
        ) : null}
      <AgainstSafe {...sameMoney(all)} today={today} inflation={inflation} />
    </>
  );
}
