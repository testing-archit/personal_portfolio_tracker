import type { CSSProperties } from "react";
import { Coins } from "lucide-react";
import { categoryColor } from "@/lib/palette";

/** Initials on the category's colour, so a fund is recognisable before it's read. */
export function Badge({ name, category, large }: { name: string; category: string; large?: boolean }) {
  const words = name.split(/\s+/).filter((word) => /^[a-z]/i.test(word));
  const initials = (words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "");
  return <span className={large ? "badge large" : "badge"} style={{ "--c": categoryColor(category) } as CSSProperties} aria-hidden="true">{category === "Gold ETF" ? <Coins size={large ? 24 : 17} /> : initials.toUpperCase()}</span>;
}
