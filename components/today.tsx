import Link from "next/link";
import { CalendarClock, ChevronRight, Flag, Flame, History, Sparkles } from "lucide-react";
import { compactInr, friendlyDate, inr, shortDate, signedPercent } from "@/lib/format";
import type { milestones, onThisDay, whyItMoved } from "@/lib/insights";

type Props = {
  greeting: string; quiet: boolean; why: ReturnType<typeof whyItMoved>; soon: { name: string; days: number; id: string } | null; sip: { name: string; amount: number; date: string; tomorrow: boolean } | null;
  marks: ReturnType<typeof milestones>; months: number; past: ReturnType<typeof onThisDay>; now: number; yearly: boolean;
};

/** The one thing worth knowing today, then small facts that change as time goes on. */
export function Today({ greeting, quiet, why, soon, sip, marks, months, past, now, yearly }: Props) {
  const latest = marks.reached[0];
  return (
    <section className="today">
      <p className="today-line"><strong>{greeting}.</strong> {soon && soon.days <= 15 ? <><Link href="/tax">{soon.name}</Link> becomes long-term in {soon.days} day{soon.days === 1 ? "" : "s"}, which usually means less tax.</>
        : sip?.tomorrow ? <>Your <span className="money">{inr.format(sip.amount)}</span> SIP into {sip.name} is due on {shortDate(sip.date)}.</>
        : why && !quiet ? <><Link href={`/holding/${why.id}`}>{why.name}</Link> moved <span className={why.percent >= 0 ? "up" : "down"}>{signedPercent(why.percent)}</span> on the last trading day and {why.text}</>
        : quiet ? "Quiet mode is on, so you see weekly figures." : "Nothing needs your attention."}</p>
      <ul className="today-cards">
        <li><Link href="/recap"><Sparkles size={17} /><span><b>Your week</b><small>A short recap</small></span><ChevronRight size={15} /></Link></li>
        {yearly ? <li><Link href="/recap?period=year"><CalendarClock size={17} /><span><b>Your year so far</b><small>In a few slides</small></span><ChevronRight size={15} /></Link></li> : null}
        {months > 1 ? <li><div><Flame size={17} /><span><b>{months} months in a row</b><small>with money put in</small></span></div></li> : null}
        {past ? <li><div><History size={17} /><span><b>{past.label}: <span className="money">{compactInr(past.value)}</span></b><small>{signedPercent((now / past.value - 1) * 100, 0)} since, new money included</small></span></div></li> : null}
        {marks.next ? <li><div><Flag size={17} /><span><b>Next mark: {compactInr(marks.next.target)}</b><i className="tiny-bar"><i style={{ width: `${marks.next.share}%` }} /></i></span></div></li> : null}
        {latest ? <li><div><Flag size={17} /><span><b>{latest.title}</b><small>{friendlyDate(latest.date!)}</small></span></div></li> : null}
      </ul>
    </section>
  );
}
