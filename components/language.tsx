/** @jsxImportSource react */
"use client";

import { createContext, useContext } from "react";
import { HINDI } from "@/lib/hindi";

const Language = createContext<"en" | "hi">("en");

export function LanguageProvider({ language, children }: { language: "en" | "hi"; children: React.ReactNode }) {
  return <Language value={language}>{children}</Language>;
}

/** One label in the person's language. lib/jsx puts this around every label it has a translation for. */
export function Say({ text }: { text: string }) {
  return useContext(Language) === "hi" ? (HINDI[text] ?? text) : text;
}
