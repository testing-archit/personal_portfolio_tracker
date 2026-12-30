// Shades of the one accent colour, for telling categories apart in the allocation bar.
const SHADES = ["var(--shade-1)", "var(--shade-2)", "var(--shade-3)", "var(--shade-4)", "var(--shade-5)", "var(--shade-6)"];

export function shade(index: number) {
  return SHADES[index % SHADES.length];
}
