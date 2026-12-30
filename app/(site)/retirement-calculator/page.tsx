import { Retirement } from "@/components/calculators";
import { Figures, SitePage } from "@/components/site/page";
import { compactInr, inr } from "@/lib/format";
import { monthlyNeeded, retirementPot } from "@/lib/plan";
import { pageMeta } from "@/lib/site";

const PATH = "/retirement-calculator";
export const metadata = pageMeta(PATH);

/** Someone spending ₹50,000 a month in today's money who stops at 60 and plans until 90. */
function plan(age: number) {
  const left = 60 - age;
  const then = 50_000 * Math.pow(1.06, left);
  const pot = retirementPot(then, 30, 6, 7);
  return { then, pot, monthly: monthlyNeeded(pot, 0, 11, left * 12) };
}
const hundreds = (value: number) => inr.format(Math.ceil(value / 100) * 100);

export default function Page() {
  const thirty = plan(30);
  return (
    <SitePage path={PATH} heading="Retirement calculator" next={["/swp-calculator", "/step-up-sip-calculator", "/sip-calculator"]}
      answer={<>If you&apos;re 30, spend ₹50,000 a month and want to stop at 60, you&apos;d need about {compactInr(thirty.pot)}. That takes around {hundreds(thirty.monthly)} a month from now at 11% growth. Rising prices are why the number is so big: at 6% a year, ₹50,000 of spending becomes {hundreds(thirty.then)}.</>}>
      <div className="card tool"><Retirement current={0} inflation={6} open /></div>
      <div className="prose">
        <h2>What waiting costs</h2>
        <Figures caption="₹50,000 a month in today's money, stopping at 60, prices rising 6%" head={["Start at", "Needed at 60", "Each month from now"]} rows={[25, 30, 35, 40, 45].map((age) => [`${age}`, compactInr(plan(age).pot), hundreds(plan(age).monthly)])} />
        <p>The amount needed is lower for a later start only because fewer years of rising prices are left. The monthly amount goes up because the money has less time to grow.</p>
        <h2>How it&apos;s worked out</h2>
        <ol><li>Today&apos;s spending is raised by the yearly price rise until the day you stop working.</li><li>The calculator finds the sum that pays that amount every month until you&apos;re 90, still rising with prices, while the rest grows 7% a year.</li><li>It then finds the level monthly investment that reaches that sum.</li></ol>
        <h2>What it leaves out</h2>
        <ul><li>EPF, NPS, a pension or rent. Take them off your monthly spending first.</li><li>Tax on withdrawals.</li><li>Large one-off costs, such as medical care or a wedding.</li><li>Bad years. Use a lower growth rate to see how the plan copes.</li></ul>
      </div>
    </SitePage>
  );
}
