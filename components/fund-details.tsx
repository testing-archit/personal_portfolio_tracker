import { PeerChart } from "@/components/peer-chart";
import type { FundFacts, Peers } from "@/lib/details";
import { friendlyDate, inr } from "@/lib/format";
import { CardHead } from "@/components/card-head";

const RISKS = ["Low", "Low to Moderate", "Moderate", "Moderately High", "High", "Very High"];

// The minimums are SEBI's, from its circular of 26 February 2026.
const CATEGORIES: Record<string, string> = {
  "Large Cap": "At least 80% goes into India's 100 biggest companies. Usually steadier than smaller companies, with less room for fast growth.",
  "Mid Cap": "At least 65% goes into companies ranked 101 to 250 by size. They can grow faster than the giants, and fall harder in bad years.",
  "Small Cap": "At least 65% goes into companies ranked 251 and below by size. The widest swings of the main equity types, so it suits money you can leave alone for many years.",
  "Flexi Cap": "At least 65% goes into shares, and the manager can pick companies of any size. More depends on the manager's choices.",
  Index: "Copies a market index instead of picking shares. Fees are low, and returns follow the index closely.",
  "Gold ETF": "Follows the price of gold in India, held in units you trade like a share. It often moves differently from shares, and pays no interest.",
  Debt: "Lends to governments and companies through bonds. Usually calmer than shares, and sensitive to interest rates.",
  Hybrid: "Mixes shares with bonds, and sometimes gold, in one fund.",
};

function RiskDial({ risk }: { risk: string }) {
  const level = RISKS.findIndex((name) => name.toLowerCase() === risk.toLowerCase());
  if (level < 0) return <strong>{risk}</strong>;
  return (
    <div className="risk">
      <div aria-hidden="true">{RISKS.map((name, i) => <i key={name} className={i <= level ? "on" : ""} style={{ "--i": i } as React.CSSProperties} />)}</div>
      <p><strong>{risk}</strong> risk, level {level + 1} of 6</p>
    </div>
  );
}

export function AboutFund({ facts, value }: { facts: FundFacts | null; value: number }) {
  if (!facts) return <section className="card"><CardHead title="About this fund" /><p className="hint">Details for a new fund usually arrive within 10 minutes. Some funds, including regular plans, aren&apos;t covered.</p></section>;
  const rows: [string, React.ReactNode][] = [];
  if (facts.fee) rows.push(["Yearly fee", <>{facts.fee}%<small>About <span className="money">{inr.format((value * facts.fee) / 100)}</span> a year on what you hold, already taken out of the NAV</small></>]);
  if (facts.sizeCrore) rows.push(["Fund size", `₹${Math.round(facts.sizeCrore).toLocaleString("en-IN")} crore`]);
  if (facts.started) rows.push(["Started", friendlyDate(facts.started)]);
  if (facts.minSip) rows.push(["Smallest SIP", inr.format(facts.minSip)]);
  if (facts.minLump) rows.push(["Smallest one-time amount", inr.format(facts.minLump)]);
  if (facts.lockInDays) rows.push(["Lock-in", `${Math.round(facts.lockInDays / 365)} years`]);
  return (
    <section className="card detail">
      <div className="card-head"><h2>About this fund</h2>{facts.house ? <p>{facts.house}</p> : null}</div>
      {facts.objective ? <p className="objective">{facts.objective}</p> : null}
      {facts.risk ? <RiskDial risk={facts.risk} /> : null}
      <dl>{rows.map(([label, content]) => <div key={label}><dt>{label}</dt><dd>{content}</dd></div>)}</dl>
      {facts.managers.length ? <div className="managers"><p>Managed by</p><ul>{facts.managers.map((name) => <li key={name}>{name}</li>)}</ul></div> : null}
    </section>
  );
}

export function CategoryCard({ category, facts, peers }: { category: string; facts: FundFacts | null; peers: Peers | null }) {
  const about = CATEGORIES[category];
  if (!about && !peers) return null;
  return (
    <section className="card">
      <CardHead title={<>{category === "Gold ETF" ? "About gold ETFs" : `${category} funds`}</>} />
      {about ? <p className="objective">{about}</p> : null}
      {facts && peers ? <PeerChart peers={peers} code={facts.source} /> : null}
    </section>
  );
}
