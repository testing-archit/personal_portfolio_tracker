"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Activity, Bell, Download, Eye, EyeOff, FileUp, LogOut, Moon, MoreVertical, Printer, RefreshCw, Scale, Settings as Gear, Sun } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { logout, stopPush } from "@/app/actions";
import { useToast } from "@/components/toast";
import { forgetPages } from "@/components/worker";
import { download } from "@/lib/download";
import { late } from "@/lib/late";
import { indiaDate } from "@/lib/dates";
import type { Holding, Settings as Choices } from "@/lib/types";

// Fetched when the menu opens, so they're here by the time one is chosen.
const ImportStatement = late(() => import("@/components/import-statement").then((file) => file.ImportStatement));
const Settings = late(() => import("@/components/settings").then((file) => file.Settings));
const TelegramSummary = late(() => import("@/components/telegram-summary").then((file) => file.TelegramSummary));
const DIALOGS = { import: ImportStatement, settings: Settings, telegram: TelegramSummary };
const getReady = () => { for (const dialog of Object.values(DIALOGS)) dialog.ready().catch(() => {}); };

function exportCsv(holdings: Holding[]) {
  const header = ["Holding", "Type", "Category", "AMFI code or symbol", "Bought", "Units", "Price paid", "Invested", "Latest price", "Price date", "Current value", "Gain", "Return %"];
  const rows = holdings.flatMap((holding) => holding.purchases.map((purchase) => [holding.name, holding.category === "Shares" ? "Share" : holding.instrumentType === "etf" ? "ETF" : "Mutual fund", holding.category, holding.code, purchase.date ?? "", purchase.units?.toFixed(4) ?? "", purchase.price ?? "", purchase.amount, holding.price ?? "", holding.priceDate ?? "", purchase.value.toFixed(2), (purchase.value - purchase.amount).toFixed(2), ((purchase.value / purchase.amount - 1) * 100).toFixed(2)]));
  download(`poonji-${indiaDate()}.csv`, [header, ...rows]);
}

/** Leaves nothing behind on this device: saved pages, and notifications about this person's money. */
async function signOut() {
  await forgetPages();
  try {
    const known = await (await navigator.serviceWorker?.getRegistration())?.pushManager?.getSubscription();
    if (known) { await stopPush(known.endpoint); await known.unsubscribe(); }
  } catch { /* Signing out matters more. */ }
  await logout();
}

type Props = { holdings: Holding[]; telegram: "unavailable" | "off" | "on"; settings: Choices; pushKey: string | null };

export function PortfolioControls({ holdings, telegram, settings, pushKey }: Props) {
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);
  const [privateMode, setPrivateMode] = useState(false);
  const [dialog, setDialog] = useState<keyof typeof DIALOGS | null>(null);
  const [refreshing, startRefresh] = useTransition();

  useEffect(() => {
    const enabled = localStorage.getItem("folio-private") === "true";
    document.body.classList.toggle("privacy-on", enabled);
    const frame = requestAnimationFrame(() => setPrivateMode(enabled));
    return () => cancelAnimationFrame(frame);
  }, []);

  function togglePrivacy() {
    const next = !privateMode;
    setPrivateMode(next);
    localStorage.setItem("folio-private", String(next));
    document.body.classList.toggle("privacy-on", next);
  }

  function toggleTheme(event: React.MouseEvent) {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    const apply = () => { document.documentElement.dataset.theme = next; };
    // The new theme spreads out from the button.
    const root = document.documentElement.style;
    root.setProperty("--from-x", `${event.clientX}px`);
    root.setProperty("--from-y", `${event.clientY}px`);
    if (document.startViewTransition) {
      document.documentElement.classList.add("theming");
      document.startViewTransition(apply).finished.finally(() => document.documentElement.classList.remove("theming"));
    } else apply();
    localStorage.setItem("folio-theme", next);
  }

  const tell = useToast();
  const show = (name: keyof typeof DIALOGS) => { DIALOGS[name].ready().then(() => setDialog(name), () => tell({ ok: false, message: "That didn't open. Check your connection and try again." })); };
  const choose = (work: () => void) => () => { menu.current?.hidePopover(); work(); };
  return (
    <>
      <button className="icon-button" aria-pressed={privateMode} onClick={togglePrivacy} aria-label={privateMode ? "Show amounts" : "Hide amounts"} title={privateMode ? "Show amounts" : "Hide amounts"}>{privateMode ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      <button className="icon-button" onClick={toggleTheme} aria-label="Switch between light and dark" title="Light or dark"><Sun className="in-dark" size={18} /><Moon className="in-light" size={18} /></button>
      <button className="icon-button" popoverTarget="more-menu" aria-label="More" title="More"><MoreVertical size={18} /></button>
      <div id="more-menu" className="menu" popover="auto" ref={menu} onToggle={getReady}>
        <button onClick={() => startRefresh(() => router.refresh())}><RefreshCw className={refreshing ? "spin" : ""} size={16} />Refresh prices</button>
        {holdings.length ? null : <Link href="/live" onClick={choose(() => {})}><Activity size={16} />Live markets</Link>}
        <Link href="/compare" onClick={choose(() => {})}><Scale size={16} />Compare funds</Link>
        <button onClick={choose(() => show("import"))}><FileUp size={16} />Import statement</button>
        {holdings.length ? <button onClick={choose(() => exportCsv(holdings))}><Download size={16} />Export to CSV</button> : null}
        {holdings.length ? <button onClick={choose(() => setTimeout(() => window.print(), 50))}><Printer size={16} />Print or save as PDF</button> : null}
        {telegram !== "unavailable" ? <button onClick={choose(() => show("telegram"))}><Bell size={16} />Evening summary{telegram === "on" ? " (on)" : ""}</button> : null}
        <button onClick={choose(() => show("settings"))}><Gear size={16} />Settings</button>
        <form action={signOut}><button><LogOut size={16} />Sign out</button></form>
      </div>
      {dialog === "import" ? <ImportStatement onClose={() => setDialog(null)} /> : null}
      {dialog === "settings" ? <Settings settings={settings} publicKey={pushKey} onClose={() => setDialog(null)} /> : null}
      {dialog === "telegram" ? <TelegramSummary on={telegram === "on"} onClose={() => setDialog(null)} /> : null}
    </>
  );
}
