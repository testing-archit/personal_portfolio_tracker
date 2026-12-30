"use client";

import { useEffect, useState } from "react";

const SECTIONS = [["overview", "Overview"], ["holdings", "Holdings"], ["contribution", "Gains"], ["mix", "Mix"], ["calendar", "Calendar"], ["planner", "Planner"]] as const;

export function SectionNav() {
  const [active, setActive] = useState<string>("overview");
  useEffect(() => {
    const observer = new IntersectionObserver((entries) => {
      const entered = entries.find((entry) => entry.isIntersecting);
      if (entered) setActive(entered.target.id);
    }, { rootMargin: "-30% 0px -65% 0px" });
    SECTIONS.forEach(([id]) => { const section = document.getElementById(id); if (section) observer.observe(section); });
    return () => observer.disconnect();
  }, []);
  return <nav aria-label="Sections">{SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} aria-current={active === id ? "true" : undefined}>{label}</a>)}</nav>;
}
