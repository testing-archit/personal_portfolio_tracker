"use client";

import { useEffect, useState } from "react";
import { savePush, saveSettings, stopPush } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import type { Settings as Choices } from "@/lib/types";

function Switch({ label, note, on, disabled, onChange }: { label: string; note: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return <label className="switch"><span><strong>{label}</strong><small>{note}</small></span><input type="checkbox" role="switch" checked={on} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /></label>;
}

const bytes = (text: string) => Uint8Array.from(atob(text.replaceAll("-", "+").replaceAll("_", "/")), (letter) => letter.charCodeAt(0));

function Notifications({ publicKey }: { publicKey: string | null }) {
  const { pending, run } = useAction();
  const [state, setState] = useState<"checking" | "on" | "off" | "blocked" | "add" | "none">("checking");
  useEffect(() => {
    const check = async () => {
      if (!publicKey || !("serviceWorker" in navigator)) return "none";
      // iPhones only allow notifications from the Home Screen app.
      if (!("PushManager" in window)) return /iPhone|iPad/.test(navigator.userAgent) ? "add" : "none";
      if (Notification.permission === "denied") return "blocked";
      const registration = await navigator.serviceWorker.getRegistration();
      return (await registration?.pushManager.getSubscription()) ? "on" : "off";
    };
    check().then(setState, () => setState("none"));
  }, [publicKey]);

  function change(on: boolean) {
    run(async () => {
      if (on && (await Notification.requestPermission()) !== "granted") {
        setState(Notification.permission === "denied" ? "blocked" : "off");
        return { ok: false, message: "Notifications weren't allowed, so nothing changed." };
      }
      const registration = await navigator.serviceWorker.ready;
      const known = await registration.pushManager.getSubscription();
      if (!on) {
        const result = known ? await stopPush(known.endpoint) : { ok: true, message: "Notifications are off" };
        await known?.unsubscribe();
        setState("off");
        return result;
      }
      const made = known ?? (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(publicKey!) }));
      const { endpoint, keys } = made.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } };
      const result = await savePush(endpoint, { p256dh: keys.p256dh, auth: keys.auth });
      setState(result.ok ? "on" : "off");
      return result;
    });
  }
  const note = { checking: "Checking this device", on: "On for this device", off: "Your evening summary, SIPs, alerts and milestones", blocked: "Blocked. Allow notifications for Poonji in your phone or browser settings first", add: "Add Poonji to your Home Screen first: Share, then Add to Home Screen", none: "This browser doesn't support them" }[state];
  return <Switch label="Notifications" note={note} on={state === "on"} disabled={pending || (state !== "on" && state !== "off")} onChange={change} />;
}

export function Settings({ settings, publicKey, onClose }: { settings: Choices; publicKey: string | null; onClose: () => void }) {
  const { pending, run } = useAction();
  const [large, setLarge] = useState(() => localStorage.getItem("folio-large") === "1");
  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="switches">
        <Notifications publicKey={publicKey} />
        <Switch label="Quiet mode" note="Weekly figures instead of daily ones, here and in your summaries" on={!!settings.quiet} disabled={pending} onChange={(quiet) => run(() => saveSettings({ quiet }))} />
        <Switch label="Large text" note="Only on this device" on={large} onChange={(on) => { setLarge(on); localStorage.setItem("folio-large", on ? "1" : "0"); document.documentElement.toggleAttribute("data-large", on); }} />
      </div>
    </Dialog>
  );
}
