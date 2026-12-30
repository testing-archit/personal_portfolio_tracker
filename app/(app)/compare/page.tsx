import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { FundPicker } from "@/components/fund-picker";
import { Header } from "@/components/header";
import { Term } from "@/components/term";
import { Unavailable } from "@/components/unavailable";
import { addMonths } from "@/lib/dates";
import { friendlyDate, signedPercent } from "@/lib/format";
import { shortName } from "@/lib/fund-names";
import { rollingReturns, worstFall } from "@/lib/history";
import { overlap } from "@/lib/inside";
import { loadPortfolio } from "@/lib/load";
import { lookUp } from "@/lib/lookup";
import { loadPrices, type Prices } from "@/lib/market";
import { periodReturn, priceOn } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";
import { CardHead } from "@/components/card-head";

export const dynamic = "force-dynamic";
export const metadata = { title: "Compare funds" };

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] ?? null;

export default async function ComparePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const query = await searchParams;
  const codes = [query.a, query.b].map((code) => (code && /^\d{1,9}$/.test(code) ? code : null));
  const supabase = await createClient();
  const chosen = codes.filter((code) => code !== null);
  const [portfolio, prices, ...known] = await Promise.all([
    loadPortfolio(supabase),
    chosen.length ? loadPrices(supabase, chosen.map((code) => `mf:${code}`), null) : (new Map() as Prices),
    ...codes.map((code) => (code ? lookUp(supabase, code) : null)),
  ]);
  if (!portfolio) return <Unavailable />;
  const held = portfolio.holdings.filter((holding) => holding.instrumentType === "mutual_fund").map((holding) => ({ code: holding.code, name: holding.short_name }));
  const funds = codes.map((code, i) => {
    const info = known[i];
    if (!code || !info) return null;
    const points = prices.get(`mf:${code}`) ?? [];
    return { code, info, name: held.find((fund) => fund.code === code)?.name ?? shortName(info.name), points, fall: worstFall(points), rolling: rollingReturns(points, 3).map((item) => item.value) };
  });
  const [a, b] = funds;
  const percent = (value: number | null | undefined) => (value === null || value === undefined ? "Too new" : signedPercent(value, 1));
  type Side = NonNullable<(typeof funds)[number]>;
  // `better` says which way is good, so the stronger figure can stand out.
  const rows: { name: React.ReactNode; get: (fund: Side) => number | null; show: (value: number | null, fund: Side) => React.ReactNode; better: 1 | -1 | 0 }[] = [
    ...([[12, "1 year"], [36, "3 years, yearly"], [60, "5 years, yearly"]] as const).map(([months, name]) => ({ name, get: (fund: Side) => periodReturn(fund.points, months), show: percent, better: 1 as const })),
    { name: <Term word="rolling">Typical 3 years, yearly</Term>, get: (fund) => middle(fund.rolling), show: percent, better: 1 },
    { name: <Term word="fall" />, get: (fund) => fund.fall?.percent ?? null, show: (value, fund) => (value === null ? "Too new" : <>{signedPercent(value, 1)}<small>{fund.fall!.back ? `back in ${Math.round(fund.fall!.days! / 30.44)} months` : "not back yet"}</small></>), better: 1 },
    { name: <Term word="expense" />, get: (fund) => fund.info.fee, show: (value) => (value === null ? "Unknown" : `${value}%`), better: -1 },
    { name: <Term word="exitload" />, get: () => null, show: (_, fund) => <span className="long">{fund.info.exitLoad ?? "Unknown"}</span>, better: 0 },
  ];
  const same = a?.info.inside && b?.info.inside ? overlap(a.info.inside, b.info.inside) : null;
  // Both lines start at 100 on the later fund's first day, at most five years back.
  let chart = null;
  if (a && b && a.points.length > 20 && b.points.length > 20) {
    const last = [a.points.at(-1)!.date, b.points.at(-1)!.date].sort()[0];
    const from = [a.points[0].date, b.points[0].date, addMonths(last, -60)].sort().at(-1)!;
    const step = Math.max(1, Math.floor(a.points.filter((point) => point.date >= from).length / 200));
    const dates = a.points.filter((point) => point.date >= from && point.date <= last).filter((_, i, all) => i % step === 0 || i === all.length - 1).map((point) => point.date);
    const lines = [a, b].map((fund) => dates.map((date) => (priceOn(fund.points, date)! / priceOn(fund.points, from)!) * 100));
    const [low, high] = [Math.min(...lines.flat()), Math.max(...lines.flat())];
    chart = { from, last, paths: lines.map((line) => line.map((value, i) => `${i ? "L" : "M"}${((i / (line.length - 1)) * 1000).toFixed(1)} ${(8 + (1 - (value - low) / (high - low || 1)) * 184).toFixed(1)}`).join("")), ends: lines.map((line) => line.at(-1)! * 100) };
  }
  return (
    <main className="shell">
      <Header portfolio={portfolio} away="analysis" />
      <div className="wrap">
        <div className="page-head"><Link className="back" href="/#analysis"><ArrowLeft size={16} />Analysis</Link><div className="title"><h1>Compare funds</h1></div></div>
        <div className="versus-pick">{(["a", "b"] as const).map((side, i) => <FundPicker key={side} side={side} now={funds[i] ? { code: funds[i].code, name: funds[i].name } : null} other={codes[1 - i]} held={held.filter((fund) => fund.code !== codes[1 - i])} />)}</div>
        {codes.some((code, i) => code && !known[i]) ? <section className="card"><p>That fund&apos;s details aren&apos;t answering. Try again in a minute.</p></section> : null}
        {chart ? <section className="card"><CardHead title="₹10,000 in each" note={<>From {friendlyDate(chart.from)} to {friendlyDate(chart.last)}.</>} /><svg className="versus-chart" viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label="Growth of both funds">{chart.paths.map((path, i) => <path key={i} d={path} className={i ? "b" : "a"} vectorEffect="non-scaling-stroke" />)}</svg><dl className="split">{[a!, b!].map((fund, i) => <div key={fund.code}><dt>{fund.name}</dt><dd className={i ? "tone-b" : "tone-a"}>₹{Math.round(chart.ends[i]).toLocaleString("en-IN")}</dd></div>)}</dl></section> : null}
        {a && b ? <section className="card table-card"><table className="versus"><thead><tr><th /><th>{a.name}</th><th>{b.name}</th></tr></thead><tbody>{rows.map((row, i) => { const [x, y] = [row.get(a), row.get(b)]; const win = row.better && x !== null && y !== null && x !== y ? ((x - y) * row.better > 0 ? 0 : 1) : null; return <tr key={i}><td>{row.name}</td><td className={win === 0 ? "win" : ""}>{row.show(x, a)}</td><td className={win === 1 ? "win" : ""}>{row.show(y, b)}</td></tr>; })}</tbody></table></section> : null}
        {same && a && b ? <section className="card"><CardHead title={<>{same.percent.toFixed(0)}% <Term word="overlap">overlap</Term></>} note={<>{same.percent >= 50 ? "Holding both adds little variety." : same.percent >= 25 ? "They share a fair amount." : "They hold mostly different companies."}</>} />{same.common.length ? <table><thead><tr><th>Company</th><th>{a.name}</th><th>{b.name}</th></tr></thead><tbody>{same.common.slice(0, 10).map((share) => <tr key={share.name}><td>{share.name}</td><td>{share.a.toFixed(1)}%</td><td>{share.b.toFixed(1)}%</td></tr>)}</tbody></table> : null}</section> : null}
        {!a || !b ? <p className="hint">Choose two funds to see their returns, falls, fees and shared companies side by side.</p> : <p className="hint">The better figure in each row is bold. Past returns don&apos;t tell you future ones.</p>}
      </div>
    </main>
  );
}
