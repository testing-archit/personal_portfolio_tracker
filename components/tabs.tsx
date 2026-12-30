"use client";

import Link from "next/link";
import { Logo } from "@/components/logo";
import { useEffect, useState, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { Activity, BarChart3, Landmark, Target, Wallet } from "lucide-react";

const TABS = [["holdings", "Holdings", Wallet], ["analysis", "Analysis", BarChart3], ["planner", "Planner", Target]] as const;
export type Tab = (typeof TABS)[number][0];
const PAGES = [["wealth", "Net worth", Landmark], ["live", "Live", Activity]] as const;
/** Where a page sits in the menu. Home is left out: its tabs decide for themselves. */
export type Place = Tab | (typeof PAGES)[number][0];

function subscribe(onChange: () => void) {
  addEventListener("hashchange", onChange);
  addEventListener("popstate", onChange);
  return () => { removeEventListener("hashchange", onChange); removeEventListener("popstate", onChange); };
}

/** Goes through pushState so Next.js knows the address; a plain #link is forgotten on the next refresh. */
function open(event: React.MouseEvent, id: Tab) {
  if (event.metaKey || event.ctrlKey || event.shiftKey) return;
  event.preventDefault();
  showTab(id);
}

export function showTab(id: Tab) {
  if (location.hash !== `#${id}`) history.pushState(null, "", `#${id}`);
  const show = () => { flushSync(() => { dispatchEvent(new Event("hashchange")); }); scrollTo(0, 0); };
  if (document.startViewTransition) document.startViewTransition(show);
  else show();
}

const tabAt = (hash: string): Tab => TABS.find(([id]) => id === hash)?.[0] ?? "holdings";
export const currentTab = () => tabAt(location.hash.slice(1));
const useTab = () => tabAt(useSyncExternalStore(subscribe, () => location.hash.slice(1), () => ""));

export function Brand({ away }: { away?: Place }) {
  return away ? <Link className="brand" href="/"><Logo /></Link> : <a className="brand" href="#holdings" onClick={(event) => open(event, "holdings")}><Logo /></a>;
}

/** Across the top on wide screens, along the bottom on phones. */
export function TabNav({ away }: { away?: Place }) {
  const own = useTab();
  const active = away ?? own;
  // Next.js only remembers the tab in an address it was told about, so a page opened at /#planner says so.
  useEffect(() => { if (!away && location.hash) history.replaceState(null, "", location.href); }, [away]);
  // Once this page has settled, the others in the menu are fetched too, so a tap shows them at once.
  const [settled, setSettled] = useState(false);
  useEffect(() => { const timer = setTimeout(() => setSettled(true), 1200); return () => clearTimeout(timer); }, []);
  const inside = (id: Tab, label: string, Icon: typeof Wallet) => <><Icon size={20} aria-hidden="true" />{label}{active === id ? <i className="tab-line" /> : null}</>;
  return <nav aria-label="Main">{TABS.map(([id, label, Icon]) => away
    ? <Link key={id} href={`/#${id}`} prefetch={settled ? true : null} aria-current={active === id ? "page" : undefined}>{inside(id, label, Icon)}</Link>
    : <a key={id} href={`#${id}`} onClick={(event) => open(event, id)} aria-current={active === id ? "page" : undefined}>{inside(id, label, Icon)}</a>)}
    {PAGES.map(([id, label, Icon]) => <Link key={id} href={`/${id}`} prefetch={settled ? true : null} aria-current={active === id ? "page" : undefined}><Icon size={20} aria-hidden="true" />{label}{active === id ? <i className="tab-line" /> : null}</Link>)}</nav>;
}

export function TabPanel({ id, children }: { id: Tab; children: React.ReactNode }) {
  const open = useTab() === id;
  // Built the first time it's opened and kept after that, so the app starts with only what's on screen.
  const [seen, setSeen] = useState(open);
  if (open && !seen) setSeen(true);
  return <div className="panel-stack" hidden={!open}>{seen || open ? children : null}</div>;
}
