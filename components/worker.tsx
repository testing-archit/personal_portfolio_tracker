"use client";

import { useEffect, useSyncExternalStore } from "react";
import { CloudOff } from "lucide-react";

const subscribe = (change: () => void) => {
  addEventListener("online", change);
  addEventListener("offline", change);
  return () => { removeEventListener("online", change); removeEventListener("offline", change); };
};

/** Starts the service worker, and says so when what's on screen is from the last visit. */
export function Worker() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  useEffect(() => { if (process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js").catch(() => {}); }, []);
  return online ? null : <p className="offline" role="status"><CloudOff size={15} />You&apos;re offline. These are the last figures saved on this device.</p>;
}

/** Forgets pages kept for offline use; for signing out. */
export const forgetPages = () => globalThis.caches?.delete("pages-1");
