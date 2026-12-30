import type { CSSProperties } from "react";
import { Coins } from "lucide-react";
import { amcLogo } from "@/lib/amc";
import { categoryColor } from "@/lib/palette";

/** The fund house's logo, or initials on the category's colour when there isn't one. */
export function Badge({ name, category, large }: { name: string; category: string; large?: boolean }) {
  const logo = amcLogo(name);
  const className = `badge${large ? " large" : ""}${logo ? " logo" : ""}`;
  // eslint-disable-next-line @next/next/no-img-element -- already the right size, and served from here.
  if (logo) return <span className={className} aria-hidden="true"><img src={logo} alt="" width={large ? 52 : 36} height={large ? 52 : 36} /></span>;
  const words = name.split(/\s+/).filter((word) => /^[a-z]/i.test(word));
  const initials = (words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "");
  return <span className={className} style={{ "--c": categoryColor(category) } as CSSProperties} aria-hidden="true">{category === "Gold ETF" ? <Coins size={large ? 24 : 17} /> : initials.toUpperCase()}</span>;
}
