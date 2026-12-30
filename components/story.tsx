"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Share2, X } from "lucide-react";
import { Badge } from "@/components/badge";
import { sharePicture } from "@/lib/share";
import { tone } from "@/lib/format";

export type Slide = { title: string; text: string; big?: string; tone?: boolean } & (
  | { kind: "line"; points: number[]; whole?: boolean }
  | { kind: "bars"; bars: { name: string; category: string; value: number; note: string }[] }
  | { kind: "versus"; bars: { name: string; value: number; category?: undefined; note?: undefined }[] }
  | { kind: "words"; days?: number[]; cheer?: boolean }
);

const percent = (value: number) => `${value >= 0 ? "+" : "−"}${Math.abs(value).toFixed(1)}%`;

/** Gains are drawn around zero; a `whole` value fills the space it moves in. */
function Line({ points, whole }: { points: number[]; whole?: boolean }) {
  if (points.length < 2) return null;
  const [low, high] = whole ? [Math.min(...points), Math.max(...points)] : [Math.min(0, ...points), Math.max(0, ...points)];
  const floor = whole ? 200 : 10 + (1 - (0 - low) / (high - low || 1)) * 180;
  const y = (value: number) => 10 + (1 - (value - low) / (high - low || 1)) * 180;
  const path = points.map((value, i) => `${i ? "L" : "M"}${(i / (points.length - 1)) * 400} ${y(value).toFixed(1)}`).join("");
  return <svg className={`story-line ${points.at(-1)! >= (whole ? points[0] : 0) ? "rising" : "falling"}`} viewBox="0 0 400 200" preserveAspectRatio="none" aria-hidden="true"><path d={`${path}L400 ${floor}L0 ${floor}Z`} fill="currentColor" opacity="0.18" />{whole ? null : <path d={`M0 ${floor}H400`} className="zero" vectorEffect="non-scaling-stroke" />}<path d={path} className="edge" vectorEffect="non-scaling-stroke" /></svg>;
}

function Art({ slide }: { slide: Slide }) {
  if (slide.kind === "line") return <Line points={slide.points} whole={slide.whole} />;
  if (slide.kind === "bars" || slide.kind === "versus") {
    const most = Math.max(0.1, ...slide.bars.map((bar) => Math.abs(bar.value)));
    return <ul className={slide.kind === "versus" ? "story-bars versus" : "story-bars"}>{slide.bars.slice(0, 7).map((bar, i) => (
      <li key={bar.name} style={{ "--i": i } as React.CSSProperties}>
        {bar.category ? <Badge name={bar.name} category={bar.category} /> : null}
        <div><p><span>{bar.name}</span><b className={tone(bar.value)}>{percent(bar.value)}</b></p><i className={bar.value >= 0 ? "rising" : "falling"}><i style={{ width: `${Math.max(2, (Math.abs(bar.value) / most) * 100)}%` }} /></i>{bar.note ? <small className="money">{bar.note}</small> : null}</div>
      </li>
    ))}</ul>;
  }
  if (slide.days) {
    const most = Math.max(0.01, ...slide.days.map(Math.abs));
    return <div className="story-days" aria-hidden="true">{slide.days.map((value, i) => <i key={i} className={value >= 0 ? "rise" : "fall"} style={{ "--i": i, height: `${8 + (Math.abs(value) / most) * 42}%` } as React.CSSProperties} />)}</div>;
  }
  // The coin from the logo, dropped once per milestone.
  return slide.cheer ? <div className="story-coins" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ "--i": i, left: `${(i * 37 + 9) % 94}%` } as React.CSSProperties} />)}</div> : null;
}

export function Story({ slides, share }: { slides: Slide[]; share: "week" | "year" | null }) {
  const router = useRouter();
  const [at, setAt] = useState(0);
  const [sharing, setSharing] = useState(false);
  const from = useRef<number | null>(null);
  const close = useCallback(() => router.push("/"), [router]);
  const go = useCallback((step: number) => setAt((now) => Math.max(0, Math.min(slides.length - 1, now + step))), [slides.length]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") close(); if (event.key === "ArrowRight") go(1); if (event.key === "ArrowLeft") go(-1); };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [close, go]);
  const slide = slides[at];
  const last = at === slides.length - 1;
  return (
    <main className="story" onPointerDown={(event) => { from.current = event.clientX; }} onPointerUp={(event) => {
      if (from.current === null || (event.target as Element).closest("button")) return;
      const moved = event.clientX - from.current;
      from.current = null;
      if (Math.abs(moved) > 40) go(moved < 0 ? 1 : -1);
      else go(event.clientX < innerWidth * 0.3 ? -1 : 1);
    }}>
      <div className="story-frame">
        <div className="story-top"><div className="story-steps" role="progressbar" aria-label="Slide" aria-valuemin={1} aria-valuemax={slides.length} aria-valuenow={at + 1}>{slides.map((_, i) => <i key={i} className={i <= at ? "on" : ""} />)}</div><button className="icon-button" aria-label="Close" onClick={close}><X size={20} /></button></div>
        <section key={at} className="story-slide" aria-live="polite">
          <h1>{slide.title}</h1>
          {slide.big ? <p className={`story-big money ${slide.tone === undefined ? "" : slide.tone ? "up" : "down"}`}>{slide.big}</p> : null}
          <p className="story-text">{slide.text}</p>
          <div className="story-art"><Art slide={slide} /></div>
        </section>
        <div className="story-foot">
          <button className="quiet-button" disabled={!at} onClick={() => go(-1)}>Back</button>
          {last ? <>{share ? <button className="quiet-button" disabled={sharing} onClick={() => { setSharing(true); sharePicture(`/share-card?period=${share}`).finally(() => setSharing(false)); }}><Share2 size={15} />Share without amounts</button> : null}<button className="button" onClick={close}>Done</button></> : <button className="button" onClick={() => go(1)}>Next</button>}
        </div>
      </div>
    </main>
  );
}
