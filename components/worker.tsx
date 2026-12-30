"use client";

import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { CloudOff } from "lucide-react";

const subscribe = (change: () => void) => {
  addEventListener("online", change);
  addEventListener("offline", change);
  return () => { removeEventListener("online", change); removeEventListener("offline", change); };
};

/** Someone in the middle of typing or reading a dialog shouldn't lose their place. */
const busy = () => Boolean(document.querySelector("dialog[open]") || document.activeElement?.matches("input:not([type=range]):not([type=checkbox]), select, textarea"));

/**
 * Starts the service worker, says when what's on screen is from the last visit, and keeps an open
 * app current. A Home Screen app can stay in memory for days, so it checks for a new version
 * whenever it's opened again and every 15 minutes, and reloads itself when there is one.
 */
export function Worker() {
  const router = useRouter();
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker?.register("/sw.js", { updateViaCache: "none" }).catch(() => {});
    let left = 0;
    let outdated = false;
    let version = document.documentElement.dataset.build ?? "";
    async function check() {
      if (document.hidden || !navigator.onLine) return;
      if (!outdated) {
        const now = await fetch("/healthz", { cache: "no-store" }).then((response) => (response.ok ? response.text() : "")).catch(() => "");
        version ||= now;
        outdated = Boolean(now) && now !== version;
      }
      if (outdated && !busy()) { await forgetPages(); location.reload(); }
    }
    // The app opens with the page saved last time, then brings its figures up to date. Not twice in
    // a row: on a failing connection that would go round in circles.
    const age = Math.abs(Date.now() - Number(document.documentElement.dataset.made));
    const last = Number(sessionStorage.getItem("folio-renewed"));
    if (age > 10_000 && navigator.onLine && Date.now() - last > 15_000) {
      sessionStorage.setItem("folio-renewed", String(Date.now()));
      router.refresh();
    }
    function onView() {
      if (document.hidden) { left = Date.now(); return; }
      check();
      navigator.serviceWorker?.getRegistration().then((registration) => registration?.update()).catch(() => {});
      // Away for five minutes or more: the figures may have moved even if the app hasn't.
      if (left && Date.now() - left > 300_000) router.refresh();
    }
    // Opened from the saved copy: replace it once there's a connection.
    const onOnline = () => { if (!busy()) location.reload(); };
    addEventListener("online", onOnline);
    check();
    const timer = setInterval(check, 900_000);
    document.addEventListener("visibilitychange", onView);
    return () => { clearInterval(timer); removeEventListener("online", onOnline); document.removeEventListener("visibilitychange", onView); };
  }, [router]);
  return online ? null : <p className="offline" role="status"><CloudOff size={15} />You&apos;re offline. These are the last figures saved on this device.</p>;
}

/** Forgets pages kept for offline use; for signing out. */
export const forgetPages = async () => { for (const name of (await globalThis.caches?.keys()) ?? []) if (name.startsWith("pages-")) await caches.delete(name); };
