"use client";

import { useSyncExternalStore } from "react";

const TABS = [["holdings", "Holdings"], ["analysis", "Analysis"], ["planner", "Planner"]] as const;
type Tab = (typeof TABS)[number][0];

function subscribe(onChange: () => void) {
  addEventListener("hashchange", onChange);
  return () => removeEventListener("hashchange", onChange);
}

function useTab(): Tab {
  const hash = useSyncExternalStore(subscribe, () => location.hash.slice(1), () => "");
  return TABS.find(([id]) => id === hash)?.[0] ?? "holdings";
}

export function TabNav() {
  const active = useTab();
  return <nav aria-label="Main">{TABS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? "page" : undefined}>{label}</a>)}</nav>;
}

export function TabPanel({ id, children }: { id: Tab; children: React.ReactNode }) {
  const active = useTab();
  return <div className="panel-stack" hidden={active !== id}>{children}</div>;
}
