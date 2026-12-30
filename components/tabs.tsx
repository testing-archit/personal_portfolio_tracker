"use client";

import Link from "next/link";
import { Logo } from "@/components/logo";
import { useEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { BarChart3, Landmark, ReceiptText, Target, Wallet } from "lucide-react";

const TABS = [["holdings", "Holdings", Wallet], ["analysis", "Analysis", BarChart3], ["planner", "Planner", Target]] as const;
type Tab = (typeof TABS)[number][0];
const PAGES = [["tax", "Tax", ReceiptText], ["wealth", "Net worth", Landmark]] as const;
/** Where a page sits in the menu. Home is left out: its tabs decide for themselves. */
export type Place = Tab | (typeof PAGES)[number][0] | "live";

function subscribe(onChange: () => void) {
  addEventListener("hashchange", onChange);
  addEventListener("popstate", onChange);
  return () => { removeEventListener("hashchange", onChange); removeEventListener("popstate", onChange); };
}

/** Goes through pushState so Next.js knows the address; a plain #link is forgotten on the next refresh. */
function open(event: React.MouseEvent, id: Tab) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
  const show = () => { flushSync(() => { dispatchEvent(new Event("hashchange")); }); scrollTo(0, 0); };
  if (document.startViewTransition) document.startViewTransition(show);
  else show();
}

function useTab(): Tab {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => "");
  return TABS.find(([id]) => id === hash)?.[0] ?? "holdings";
}

export function Brand({ away }: { away?: Place }) {
  return away ? <Link className="brand" href="/"><Logo /></Link> : <a className="brand" href="#holdings" onClick={(event) => open(event, "holdings")}><Logo /></a>;
}

/** Across the top on wide screens, along the bottom on phones. */
export function TabNav({ away }: { away?: Place }) {
  const own = useTab();
  const active = away ?? own;
  // Next.js only remembers the tab in an address it was told about, so a page opened at /#planner says so.
  useEffect(() => { if (!away && location.hash) history.replaceState(null, "", location.href); }, [away]);
  return <nav aria-label="Main">{TABS.map(([id, label, Icon]) => <a key={id} href={away ? `/#${id}` : `#${id}`} onClick={(event) => { if (!away) open(event, id); }} aria-current={active === id ? "page" : undefined}><Icon size={20} aria-hidden="true" />{label}{active === id ? <i className="tab-line" /> : null}</a>)}
    {PAGES.map(([id, label, Icon]) => <Link key={id} href={`/${id}`} aria-current={active === id ? "page" : undefined}><Icon size={20} aria-hidden="true" />{label}{active === id ? <i className="tab-line" /> : null}</Link>)}</nav>;
}

export function TabPanel({ id, children }: { id: Tab; children: React.ReactNode }) {
  const active = useTab();
  return <div className="panel-stack" hidden={active !== id}>{children}</div>;
}
