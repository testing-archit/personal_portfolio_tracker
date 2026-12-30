"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { currentTab, showTab, type Tab } from "@/components/tabs";
import { nextPlace, PLACES, swipe } from "@/lib/swipe";

const FAR = 64;

/** Places where a sideways drag already means something. */
function takesDrags(start: Element) {
  if (start.closest(".plot, .ticker, dialog, [popover], input, select, textarea")) return true;
  for (let at: Element | null = start; at && at !== document.body; at = at.parentElement) if (at.scrollWidth > at.clientWidth + 4 && /auto|scroll/.test(getComputedStyle(at).overflowX)) return true;
  return false;
}

/** Swipe sideways between the places in the menu. In the Home Screen app, which has no reload of its own, pull down to refresh. */
export function Gestures() {
  const router = useRouter();
  const path = usePathname();
  const [refreshing, startRefresh] = useTransition();
  const [ready, setReady] = useState(false);
  const mark = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const app = matchMedia("(display-mode: standalone)").matches;
    let from: { x: number; y: number; at: number; swipes: boolean; pulls: boolean } | null = null;
    let pulled = 0;
    const pull = (distance: number) => { pulled = distance; mark.current?.style.setProperty("--pull", String(distance)); setReady(distance >= FAR); };

    function start(event: TouchEvent) {
      const target = event.target as Element;
      const [touch] = event.touches;
      if (event.touches.length > 1 || !target.closest(".wrap") || document.querySelector("dialog[open]")) { from = null; pull(0); return; }
      // The phone's own "go back" starts at the edge.
      const edge = touch.clientX < 28 || touch.clientX > innerWidth - 28;
      from = { x: touch.clientX, y: touch.clientY, at: event.timeStamp, swipes: !edge && !takesDrags(target), pulls: app && scrollY <= 0 && !target.closest("input, .plot") };
    }
    function move(event: TouchEvent) {
      if (!from?.pulls) return;
      const [touch] = event.touches;
      const down = touch.clientY - from.y;
      if (Math.abs(touch.clientX - from.x) > down) { pull(0); return; }
      pull(Math.min(84, Math.max(0, down * 0.45)));
    }
    function end(event: TouchEvent) {
      if (!from) return;
      const [touch] = event.changedTouches;
      const way = from.swipes ? swipe(touch.clientX - from.x, touch.clientY - from.y, event.timeStamp - from.at) : 0;
      const refresh = pulled >= FAR;
      from = null;
      pull(0);
      if (refresh) { startRefresh(() => router.refresh()); return; }
      const here = path === "/" ? currentTab() : PLACES.find((place) => path === `/${place}`);
      const next = way && here ? nextPlace(here, way) : null;
      if (!next) return;
      const page = next === "wealth" || next === "live";
      if (page) router.push(`/${next}`);
      else if (path === "/") showTab(next as Tab);
      else router.push(`/#${next}`);
    }
    const cancel = () => { from = null; pull(0); };
    addEventListener("touchstart", start, { passive: true });
    addEventListener("touchmove", move, { passive: true });
    addEventListener("touchend", end, { passive: true });
    addEventListener("touchcancel", cancel, { passive: true });
    return () => { removeEventListener("touchstart", start); removeEventListener("touchmove", move); removeEventListener("touchend", end); removeEventListener("touchcancel", cancel); };
  }, [path, router]);

  return <p ref={mark} className={`pull${refreshing ? " busy" : ""}${ready ? " ready" : ""}`} role="status" aria-label={refreshing ? "Refreshing prices" : undefined}><RefreshCw size={18} className={refreshing ? "spin" : ""} aria-hidden="true" /></p>;
}
