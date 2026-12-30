import { WhatIf } from "@/components/calculators";
import { Figures, SitePage } from "@/components/site/page";
import { indiaDate } from "@/lib/dates";
import { compactInr, inr } from "@/lib/format";
import { project } from "@/lib/plan";
import { pageMeta } from "@/lib/site";

const PATH = "/step-up-sip-calculator";
export const metadata = pageMeta(PATH);

const grow = (step: number, years: number) => project(0, 10_000, step, 12, years * 12).at(-1)!;

export default function Page() {
  const [level, raised] = [grow(0, 20), grow(10, 20)];
  return (
    <SitePage path={PATH} heading="Step-up SIP calculator" next={["/sip-calculator", "/retirement-calculator", "/guides/what-is-xirr"]}
      answer={<>A step-up SIP rises by a set percentage every year. Starting at ₹10,000 a month and raising it 10% a year gives about {compactInr(raised.value)} after 20 years at 12% growth, against {compactInr(level.value)} if it never rises. You also put in more: {compactInr(raised.paid)} instead of {compactInr(level.paid)}.</>}>
      <div className="card tool"><WhatIf current={0} monthly={10_000} step={10} today={indiaDate()} /></div>
      <div className="prose">
        <h2>What each yearly rise adds</h2>
        <Figures caption="Starting at ₹10,000 a month, growing 12% a year" head={["Raised by", "10 years", "20 years", "You put in over 20"]} rows={[0, 5, 10, 15].map((step) => [`${step}% a year`, compactInr(grow(step, 10).value), compactInr(grow(step, 20).value), compactInr(grow(step, 20).paid)])} />
        <h2>How it&apos;s worked out</h2>
        <p>The amount stays the same for 12 months and then goes up. With a 10% rise, ₹10,000 becomes ₹11,000 in the second year and ₹12,100 in the third. By the twentieth year it&apos;s {inr.format(Math.round(10_000 * Math.pow(1.1, 19)))} a month.</p>
        <h2>How much should it rise?</h2>
        <p>A rise close to your usual pay rise keeps the SIP at about the same share of your income. Look at the last year&apos;s amount before you settle on a number: a high rise is easy at first and hard later.</p>
        <h2>Is the extra all growth?</h2>
        <p>No. Of the {compactInr(raised.value - level.value)} extra in the example, {compactInr(raised.paid - level.paid)} is money you put in and {compactInr(raised.value - level.value - (raised.paid - level.paid))} is growth on it.</p>
      </div>
    </SitePage>
  );
}
