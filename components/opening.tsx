import { APP_BY, APP_NAME, COIN, MARK } from "@/lib/brand";

/** Runs before the first paint: only in the Home Screen app, once each time it's opened. A tap skips it. */
export const startOpening = `try{if((navigator.standalone||matchMedia("(display-mode: standalone)").matches)&&!sessionStorage.getItem("folio-opened")){sessionStorage.setItem("folio-opened","1");var r=document.documentElement,m=document.querySelector('meta[name="theme-color"]'),c=m&&m.content,end=function(){delete r.dataset.opening;if(m)m.content=c};r.dataset.opening="";if(m)m.content="#2450d3";setTimeout(end,3000);addEventListener("pointerdown",end,{once:true})}}catch{}`;

/** The app's opening: the pot is drawn, a coin drops in, and the name rises as a line grows behind it. */
export function Opening() {
  return (
    <div className="opening" aria-hidden="true">
      <svg className="opening-line" viewBox="0 0 400 300" preserveAspectRatio="none">
        <path className="fill" d="M0 262L40 250L78 256L120 214L158 226L200 172L238 188L282 122L320 136L400 40V300H0Z" />
        <path className="edge" pathLength={1} vectorEffect="non-scaling-stroke" d="M0 262L40 250L78 256L120 214L158 226L200 172L238 188L282 122L320 136L400 40" />
      </svg>
      <div className="opening-mark">
        <svg viewBox="0 0 64 64"><path className="pot" pathLength={1} d={MARK} /><circle className="ripple" cx="32" cy="18" r="7" /><circle className="coin" cx="32" cy="18" r="7" fill={COIN} /></svg>
        <p>{[...APP_NAME].map((letter, i) => <span key={i} style={{ "--i": i } as React.CSSProperties}>{letter}</span>)}</p>
        <small>{APP_BY}</small>
      </div>
    </div>
  );
}
