/** The menu, left to right. */
export const PLACES = ["holdings", "analysis", "planner", "wealth", "live"] as const;
export type SwipePlace = (typeof PLACES)[number];

/** 1 for the next place, -1 for the one before, 0 for anything that isn't a quick, clearly sideways drag. */
export function swipe(x: number, y: number, took: number): -1 | 0 | 1 {
  if (Math.abs(x) < 70 || Math.abs(x) < Math.abs(y) * 2 || took > 600) return 0;
  return x < 0 ? 1 : -1;
}

export const nextPlace = (here: SwipePlace, way: -1 | 1): SwipePlace | null => PLACES[PLACES.indexOf(here) + way] ?? null;
