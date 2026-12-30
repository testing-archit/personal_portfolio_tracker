"use client";

import { useEffect, useState, useTransition } from "react";
import { Eye, EyeOff, Moon, Printer, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";

export function PortfolioControls() {
  const router = useRouter();
  const [privateMode, setPrivateMode] = useState(false);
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

  function toggleTheme() {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("folio-theme", next);
  }

  return (
    <>
      <button className="icon-button" aria-pressed={privateMode} onClick={togglePrivacy} aria-label={privateMode ? "Show portfolio values" : "Hide portfolio values"} title={privateMode ? "Show values" : "Privacy mode"}>{privateMode ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
      <button className="icon-button" onClick={() => startRefresh(() => router.refresh())} aria-label="Refresh prices" title="Refresh prices"><RefreshCw className={refreshing ? "spin" : ""} size={18}/></button>
      <button className="icon-button" onClick={toggleTheme} aria-label="Switch between light and dark" title="Light or dark"><Moon size={18}/></button>
      <button className="icon-button print" onClick={() => window.print()} aria-label="Print portfolio report" title="Print or save PDF"><Printer size={18}/></button>
    </>
  );
}
