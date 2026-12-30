"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { FundSearch } from "@/components/add-holding";
import { Dialog } from "@/components/dialog";

type Choice = { code: string; name: string };

export function FundPicker({ side, now, other, held }: { side: "a" | "b"; now: Choice | null; other: string | null; held: Choice[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  function pick(code: string) {
    setOpen(false);
    const next = { [side]: code, ...(other ? { [side === "a" ? "b" : "a"]: other } : {}) };
    start(() => router.push(`/compare?${new URLSearchParams(next)}`));
  }
  return (
    <>
      <button className={`fund-choice ${side}`} onClick={() => setOpen(true)} aria-busy={pending}><i />{pending ? "Looking it up" : now ? now.name : "Choose a fund"}</button>
      {open ? <Dialog title="Choose a fund" onClose={() => setOpen(false)}>
        {held.length ? <><p className="hint">Yours</p><div className="chips">{held.map((fund) => <button key={fund.code} className="quiet-button" onClick={() => pick(fund.code)}>{fund.name}</button>)}</div></> : null}
        <FundSearch onPick={(match) => pick(String(match.code))} />
      </Dialog> : null}
    </>
  );
}
