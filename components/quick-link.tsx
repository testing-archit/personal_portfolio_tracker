"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * Loads the page when a finger or the pointer reaches the link, before it's let go. A plain Link asks
 * the server about every link on screen, which the moving prices alone turned into hundreds a minute.
 */
export function QuickLink(props: ComponentProps<typeof Link>) {
  const [near, setNear] = useState(false);
  const come = () => setNear(true);
  return <Link {...props} prefetch={near} onMouseEnter={come} onTouchStart={come} onFocus={come} />;
}
