"use client";

import { Moon, Sun } from "lucide-react";

/** Dark or light, remembered on this device only. */
export function ThemeSwitch() {
  function change() {
    const root = document.documentElement;
    const theme = root.dataset.theme === "light" ? "dark" : "light";
    root.dataset.theme = theme;
    try { localStorage.setItem("folio-theme", theme); } catch {}
  }
  return <button type="button" className="icon-button theme-switch" onClick={change} aria-label="Switch between dark and light"><Sun size={18} /><Moon size={18} /></button>;
}
