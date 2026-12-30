"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { Bell, Download, Eye, EyeOff, FileUp, LogOut, Moon, MoreVertical, Printer, RefreshCw, Sun } from "lucide-react";
import { useRouter } from "next/navigation";
import { logout } from "@/app/actions";
import { ImportStatement } from "@/components/import-statement";
import { TelegramSummary } from "@/components/telegram-summary";
import type { Holding } from "@/lib/types";

function exportCsv(holdings: Holding[]) {
  const header = ["Holding", "Type", "Category", "AMFI code or symbol", "Bought", "Units", "Price paid", "Invested", "Latest price", "Price date", "Current value", "Gain", "Return %"];
  const rows = holdings.flatMap((holding) => holding.purchases.map((purchase) => [holding.name, holding.instrumentType === "etf" ? "ETF" : "Mutual fund", holding.category, holding.code, purchase.date ?? "", purchase.units?.toFixed(4) ?? "", purchase.price ?? "", purchase.amount, holding.price ?? "", holding.priceDate ?? "", purchase.value.toFixed(2), (purchase.value - purchase.amount).toFixed(2), ((purchase.value / purchase.amount - 1) * 100).toFixed(2)]));
  const csv = [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `folio-${new Date().toISOString().slice(0, 10)}.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

type Props = { holdings: Holding[]; telegram: "unavailable" | "off" | "on" };

export function PortfolioControls({ holdings, telegram }: Props) {
  const router = useRouter();
  const menu = useRef<HTMLDivElement>(null);
  const [privateMode, setPrivateMode] = useState(false);
  const [dialog, setDialog] = useState<"import" | "telegram" | null>(null);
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

  const choose = (work: () => void) => () => { menu.current?.hidePopover(); work(); };
  return (
    <>
      <button className="icon-button" aria-pressed={privateMode} onClick={togglePrivacy} aria-label={privateMode ? "Show amounts" : "Hide amounts"} title={privateMode ? "Show amounts" : "Hide amounts"}>{privateMode ? <EyeOff size={18} /> : <Eye size={18} />}</button>
      <button className="icon-button" onClick={() => startRefresh(() => router.refresh())} aria-label="Refresh prices" title="Refresh prices"><RefreshCw className={refreshing ? "spin" : ""} size={18} /></button>
      <button className="icon-button" onClick={toggleTheme} aria-label="Switch between light and dark" title="Light or dark"><Sun className="in-dark" size={18} /><Moon className="in-light" size={18} /></button>
      <button className="icon-button" popoverTarget="more-menu" aria-label="More" title="More"><MoreVertical size={18} /></button>
      <div id="more-menu" className="menu" popover="auto" ref={menu}>
        <button onClick={choose(() => setDialog("import"))}><FileUp size={16} />Import statement</button>
        {holdings.length ? <button onClick={choose(() => exportCsv(holdings))}><Download size={16} />Export to CSV</button> : null}
        {holdings.length ? <button onClick={choose(() => setTimeout(() => window.print(), 50))}><Printer size={16} />Print or save as PDF</button> : null}
        {telegram !== "unavailable" ? <button onClick={choose(() => setDialog("telegram"))}><Bell size={16} />Evening summary{telegram === "on" ? " (on)" : ""}</button> : null}
        <form action={logout}><button><LogOut size={16} />Sign out</button></form>
      </div>
      {dialog === "import" ? <ImportStatement onClose={() => setDialog(null)} /> : null}
      {dialog === "telegram" ? <TelegramSummary on={telegram === "on"} onClose={() => setDialog(null)} /> : null}
    </>
  );
}
