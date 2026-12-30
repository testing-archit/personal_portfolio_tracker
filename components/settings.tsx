"use client";

import { useEffect, useState } from "react";
import { finishPasskey, listPasskeys, removePasskey, savePush, saveSettings, startPasskey, stopPush } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { passkeysWork } from "@/components/face-login";
import { useAction } from "@/components/toast";
import { indiaDate } from "@/lib/dates";
import { friendlyDate } from "@/lib/format";
import { createPasskey } from "@/lib/passkey";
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

function FaceId() {
  const { pending, run } = useAction();
  const [keys, setKeys] = useState<Awaited<ReturnType<typeof listPasskeys>> | null>(null);
  useEffect(() => { listPasskeys().then(setKeys, () => setKeys([])); }, []);
  const again = () => { listPasskeys().then(setKeys, () => {}); };
  const add = () => run(async () => {
    const ask = await startPasskey();
    if (!ask) return { ok: false, message: "That isn't answering. Try again in a minute." };
    try {
      return await finishPasskey(ask.id, await createPasskey(ask.options));
    } catch (error) {
      return { ok: false, message: error instanceof Error && error.name === "InvalidStateError" ? "This device is already set up." : "Cancelled. Nothing was changed." };
    }
  }, again);
  if (!passkeysWork()) return null;
  return (
    <div className="switch face-row"><span><strong>Face ID or fingerprint</strong><small>{keys?.length ? "Sign in without typing your password" : "Set it up on this device to sign in without a password"}</small>
      {keys?.map((key) => <small key={key.id} className="key-line">{key.name}, added {friendlyDate(indiaDate(new Date(key.added)))} <button type="button" className="link-button" disabled={pending} onClick={() => run(() => removePasskey(key.id), again)}>Remove</button></small>)}</span>
      <button type="button" className="quiet-button" onClick={add} disabled={pending || !keys}>{keys?.length ? "Add device" : "Set up"}</button></div>
  );
}

export function Settings({ settings, publicKey, onClose }: { settings: Choices; publicKey: string | null; onClose: () => void }) {
  const { pending, run } = useAction();
  const [large, setLarge] = useState(() => localStorage.getItem("folio-large") === "1");
  const [light, setLight] = useState(() => document.documentElement.dataset.theme === "light");
  return (
    <Dialog title="Settings" onClose={onClose}>
      <div className="switches">
        <Notifications publicKey={publicKey} />
        <FaceId />
        <Switch label="Quiet mode" note="Weekly figures instead of daily ones, here and in your summaries" on={!!settings.quiet} disabled={pending} onChange={(quiet) => run(() => saveSettings({ quiet }))} />
        <Switch label="Light mode" note="Only on this device" on={light} onChange={(on) => { setLight(on); localStorage.setItem("folio-theme", on ? "light" : "dark"); document.documentElement.dataset.theme = on ? "light" : "dark"; }} />
        <Switch label="Large text" note="Only on this device" on={large} onChange={(on) => { setLarge(on); localStorage.setItem("folio-large", on ? "1" : "0"); document.documentElement.toggleAttribute("data-large", on); }} />
        <label className="switch"><span><strong>Language</strong><small>Menus, headings and labels. Longer text stays in English</small></span><select value={settings.language ?? "en"} disabled={pending} onChange={(event) => run(() => saveSettings({ language: event.target.value === "hi" ? "hi" : "en" }))}><option value="en">English</option><option value="hi">हिन्दी</option></select></label>
      </div>
    </Dialog>
  );
}
