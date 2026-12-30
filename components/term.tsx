"use client";

import { useId } from "react";
import { GLOSSARY, type Word } from "@/lib/glossary";

/** A word that explains itself when tapped. */
export function Term({ word, children }: { word: Word; children?: React.ReactNode }) {
  const id = `term-${useId().replace(/[^a-z0-9]/gi, "")}`;
  const [title, text] = GLOSSARY[word];
  return <><button type="button" className="term" popoverTarget={id}>{children ?? title}</button><span id={id} popover="auto" className="term-card"><strong>{title}</strong>{text}</span></>;
}
