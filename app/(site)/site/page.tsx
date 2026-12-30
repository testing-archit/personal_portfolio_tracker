import Image from "next/image";
import Link from "next/link";
import { Structured } from "@/components/site/page";
import { Pot } from "@/components/site/pot";
import { project, withdraw } from "@/lib/plan";
import { pageAt, pageMeta, pagesOf } from "@/lib/site";

export const metadata = { ...pageMeta("/"), title: { absolute: "Poonji: SIP, retirement and mutual fund tax calculators" } };

/** A curve worked out by the calculators themselves, drawn on a 200 by 100 grid. */
function curve(values: number[], top = Math.max(...values)) {
  return values.map((value, i) => `${i ? "L" : "M"}${((i / (values.length - 1)) * 200).toFixed(1)} ${(96 - (value / top) * 86).toFixed(1)}`).join("");
}
const area = (line: string) => `${line}L200 100L0 100Z`;
const yearly = <T,>(path: T[]) => path.filter((_, i) => i % 12 === 0);

const sip = yearly(project(0, 10_000, 0, 12, 240));
const raised = yearly(project(0, 10_000, 10, 12, 240));
const spend = yearly(withdraw(5_000_000, 40_000, 5, 8).path);
const saving = yearly(project(0, 10_000, 0, 11, 360)).map((point) => point.value);
const spending = yearly(withdraw(saving.at(-1)!, saving.at(-1)! * 0.0055, 6, 7).path).slice(0, 31);

const PICTURES: Record<string, { ask: string; art: React.ReactNode }> = {
  "/sip-calculator": { ask: "What will my SIP become?", art: <><path className="fill" d={area(curve(sip.map((p) => p.value)))} /><path className="gold" d={area(curve(sip.map((p) => p.paid), sip.at(-1)!.value))} /><path className="line" d={curve(sip.map((p) => p.value))} /></> },
  "/step-up-sip-calculator": { ask: "What if I raise it every year?", art: <><path className="fill" d={area(curve(raised.map((p) => p.value)))} /><path className="line" d={curve(raised.map((p) => p.value))} /><path className="line dashed" d={curve(sip.map((p) => p.value), raised.at(-1)!.value)} /></> },
  "/retirement-calculator": { ask: "How much do I need to retire?", art: <><path className="fill" d={area(curve([...saving, ...spending.slice(1)]))} /><path className="line" d={curve([...saving, ...spending.slice(1)])} /></> },
  "/swp-calculator": { ask: "How long will my money last?", art: <><path className="fill" d={area(curve(spend))} /><path className="line" d={curve(spend)} /></> },
  "/capital-gains-tax-calculator": { ask: "How much tax will I pay?", art: <><rect className="gold" x="0" y="34" width="83.3" height="66" /><rect className="fill" x="83.3" y="34" width="116.7" height="66" /><rect className="solid" x="83.3" y="34" width="15.2" height="66" /></> },
};

export default function Home() {
  return (
    <div className="landing">
      <Structured path="/" />
      <section className="hero-band">
        <div className="hero-inner">
          <div className="hero-words">
            <h1>A little every month fills the pot</h1>
            <p>Poonji (पूँजी, savings) has free calculators and plain guides for mutual funds in India. No login, no ads, nothing to buy.</p>
          </div>
          <Pot />
        </div>
      </section>

      <section className="band" id="calculators">
        <h2>Work it out in a minute</h2>
        <ul className="asks">
          {pagesOf("calculator").map((page) => <li key={page.path}><Link href={page.path}>
            <strong>{PICTURES[page.path].ask}</strong><span>{page.name}</span>
            <svg viewBox="0 0 200 100" preserveAspectRatio="none" aria-hidden="true">{PICTURES[page.path].art}</svg>
          </Link></li>)}
        </ul>
      </section>

      <section className="tracker-band">
        <div className="band">
          <div className="tracker-words"><h2>The tracker it grew out of</h2><p>Poonji started as a private place to follow our own funds: the real yearly return, the tax on a sale, and how much two funds overlap. It&apos;s invite-only, but you can look around.</p><Link className="button" href="/portfolio-tracker">See the tracker</Link></div>
          <figure className="tracker-shots"><Image src="/shots/holdings.png" alt="The tracker on a computer, with made-up funds and amounts" width={1280} height={800} unoptimized /><Image className="phone" src="/shots/phone.png" alt="The tracker on a phone" width={390} height={844} unoptimized /><figcaption>Made-up funds and amounts.</figcaption></figure>
        </div>
      </section>

      <section className="band">
        <h2>Things fund apps rarely explain</h2>
        <ul className="reads">{pagesOf("guide").map((page) => <li key={page.path}><Link href={page.path}><strong>{page.name}</strong><span>{page.description}</span></Link></li>)}</ul>
      </section>

      <section className="band promise"><p>Poonji earns nothing from what you choose. It sells no funds, takes no commission and keeps nothing you type.</p><Link href="/about">{pageAt("/about").name}</Link></section>
    </div>
  );
}
