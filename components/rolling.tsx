import type { CSSProperties } from "react";

/** A figure whose digits roll into place, and roll again when it changes. Plain CSS. */
export function Rolling({ text }: { text: string }) {
  return (
    <span className="roll money">
      <span className="sr-only">{text}</span>
      {[...text].map((char, i) => /\d/.test(char)
        ? <span key={text.length - i} className="digit" aria-hidden="true"><span style={{ "--d": char, "--i": i } as CSSProperties}>{"0\n1\n2\n3\n4\n5\n6\n7\n8\n9"}</span></span>
        : <span key={text.length - i} aria-hidden="true">{char}</span>)}
    </span>
  );
}
