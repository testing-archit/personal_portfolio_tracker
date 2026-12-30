import { redirect } from "next/navigation";
import { Story, type Slide } from "@/components/story";
import { Unavailable } from "@/components/unavailable";
import { addDays, indiaDate } from "@/lib/dates";
import { against, friendlyDate, inr, shortDate, signedInr, signedPercent, tone } from "@/lib/format";
import { milestones, movers, periodMove, streak } from "@/lib/insights";
import { loadPortfolio } from "@/lib/load";
import { NIFTY } from "@/lib/market";
import { getDailyMovement, getSeries, priceOn } from "@/lib/portfolio";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const metadata = { title: "Recap" };

export default async function Recap({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const yearly = (await searchParams).period === "year";
  const portfolio = await loadPortfolio(await createClient());
  if (!portfolio) return <Unavailable />;
  const { holdings, all, prices, start } = portfolio;
  if (!holdings.length) redirect("/");
  const today = indiaDate();
  // January's recap is of the year that just ended.
  const year = today.slice(5, 7) === "01" ? Number(today.slice(0, 4)) - 1 : Number(today.slice(0, 4));
  const full = getSeries(all, prices, start);
  const end = yearly && !today.startsWith(String(year)) ? `${year}-12-31` : today;
  const series = full.filter((point) => point.date <= end);
  const from = yearly ? `${year - 1}-12-31` : addDays(series.at(-1)?.date ?? today, -7);
  const moves = getDailyMovement(series);
  const move = periodMove(moves, from);
  if (!move) return <Story slides={[{ kind: "words", title: "Nothing to recap yet", text: "Come back once a few days of prices are in." }]} share={null} />;
  // New money can make the rupees and the percentage point opposite ways. Then only the rupees are shown.
  const agrees = Math.sign(move.amount) * Math.sign(move.percent) >= 0;
  const word = yearly ? "year" : "week";
  const best = movers(holdings, prices, from, end);
  const rising = [...best].sort((a, b) => b.percent - a.percent);
  const nifty = prices.get(NIFTY) ?? [];
  const began = from > start ? from : start;
  const [then, now] = [priceOn(nifty, began), priceOn(nifty, end)];
  const index = then && now ? (now / then - 1) * 100 : null;
  const added = all.flatMap((holding) => holding.flows).filter((flow) => flow.date > from && flow.date <= end);
  const put = added.reduce((sum, flow) => sum + Math.max(0, flow.amount), 0);
  const inside = moves.filter((item) => item.date > from);
  const top = inside.reduce((a, b) => (b.change > a.change ? b : a));
  const low = inside.reduce((a, b) => (b.change < a.change ? b : a));
  const marks = milestones(series, start, end).reached.filter((mark) => mark.date! > from);
  const months = streak(holdings, today);

  const slides: Slide[] = [
    { kind: "line", title: yearly ? `Your ${year}` : "Your week", big: signedInr(move.amount), tone: tone(move.amount, 0), text: `${agrees ? `${signedPercent(move.percent)} from` : "From"} ${yearly ? friendlyDate(began) : shortDate(began)} to ${shortDate(move.to)}, not counting money you added.`, points: [{ date: began, value: 0 }, ...inside.map((item, i) => ({ date: item.date, value: inside.slice(0, i + 1).reduce((sum, day) => sum + day.amount, 0) }))].map((point) => point.value) },
    { kind: "bars", title: "What moved it", text: `Each holding this ${word}.`, bars: rising.map((item) => ({ name: item.name, category: item.category, value: item.percent, note: signedInr(item.amount) })) },
    ...(index !== null ? [{ kind: "versus" as const, title: against(move.percent, index).side === "flat" ? "Level with the Nifty 50" : move.percent >= index ? "Ahead of the Nifty 50" : "Behind the Nifty 50", text: against(move.percent, index).side === "flat" ? `Almost the same this ${word}.` : move.percent >= index ? `By ${(move.percent - index).toFixed(1)}% this ${word}.` : `By ${(index - move.percent).toFixed(1)}% this ${word}. One ${word} says little about a fund.`, bars: [{ name: "You", value: move.percent }, { name: "Nifty 50", value: index }] }] : []),
    { kind: "words", title: yearly ? "Your biggest days" : `${move.up} of ${move.days} days were up`, text: `Best: ${shortDate(top.date)}, ${signedPercent(top.change)}. Hardest: ${shortDate(low.date)}, ${signedPercent(low.change)}.`, days: inside.slice(-60).map((item) => item.change) },
    ...(put > 0 ? [{ kind: "words" as const, cheer: true, title: "You put in", big: inr.format(put), text: `${added.filter((flow) => flow.amount > 0).length} purchase${added.filter((flow) => flow.amount > 0).length === 1 ? "" : "s"} this ${word}.${months > 1 ? ` That's ${months} months in a row.` : ""}` }] : []),
    ...(marks.length ? [{ kind: "words" as const, title: marks[0].title, text: `On ${friendlyDate(marks[0].date!)}.${marks.length > 1 ? ` Also: ${marks.slice(1, 4).map((mark) => mark.title.charAt(0).toLowerCase() + mark.title.slice(1)).join(", ")}.` : ""}`, cheer: true }] : []),
    { kind: "line", points: series.filter((point) => point.date >= began).map((point) => point.value), whole: true, title: yearly ? "That was your year" : "That's your week", big: inr.format(series.at(-1)!.value), text: `Your portfolio on ${friendlyDate(series.at(-1)!.date)}. The next recap is ready ${yearly ? `at the end of ${year + 1}` : `after ${shortDate(addDays(today, 7))}`}.` },
  ];
  return <Story slides={slides} share={yearly ? "year" : "week"} />;
}
