"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { addPurchase, searchSchemes } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { CATEGORIES, guessCategory, shortName } from "@/lib/fund-names";
import type { SchemeMatch } from "@/lib/search";
import type { Holding, Kind } from "@/lib/types";

export function FundSearch({ onPick }: { onPick: (match: SchemeMatch) => void }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ query: string; matches: SchemeMatch[] | null } | null>(null);
  const text = query.trim();

  useEffect(() => {
    if (text.length < 3) return;
    let stale = false;
    const timer = setTimeout(() => {
      searchSchemes(text).then((matches) => { if (!stale) setResult({ query: text, matches }); }, () => { if (!stale) setResult({ query: text, matches: null }); });
    }, 300);
    return () => { stale = true; clearTimeout(timer); };
  }, [text]);

  const current = result?.query === text ? result : null;
  return (
    <div className="finder">
      <label>Find your fund<input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Type at least 3 letters of its name" autoFocus /></label>
      {text.length >= 3 ? (
        <div className="matches" aria-live="polite">
          {!current ? <p>Searching</p> : current.matches === null ? <p>Search isn&apos;t answering. Try again in a minute.</p> : current.matches.length === 0 ? <p>No fund has that name. Try fewer words.</p> : (
            <ul>{current.matches.map((match) => <li key={match.code}><button type="button" onClick={() => onPick(match)}>{match.name}</button></li>)}</ul>
          )}
        </div>
      ) : null}
    </div>
  );
}

function FundAmounts() {
  const [monthly, setMonthly] = useState(false);
  return (
    <>
      <div className="segmented wide" role="group" aria-label="How you bought">
        <button type="button" aria-pressed={!monthly} onClick={() => setMonthly(false)}>One time</button>
        <button type="button" aria-pressed={monthly} onClick={() => setMonthly(true)}>Monthly SIP</button>
      </div>
      <label>{monthly ? "Amount each month" : "Amount invested"}<input name="invested_amount" type="number" min="1" step="0.01" placeholder={monthly ? "5000" : "25000"} required autoFocus /></label>
      <label>{monthly ? "First instalment" : "Date you bought"}<input name="purchase_date" type="date" required /></label>
      {monthly ? <><p className="hint wide"><input type="hidden" name="monthly" value="1" />Adds one purchase for every month up to today, using each month&apos;s NAV.</p>
        <label className="check wide"><input type="checkbox" name="keep" defaultChecked />Add each new instalment on its own when its NAV is out</label></> : <>
        <label>Units (optional)<input name="units" type="number" min="0" step="0.000001" placeholder="Estimated if blank" /></label>
        <label>NAV you paid (optional)<input name="price" type="number" min="0" step="0.0001" placeholder="Estimated if blank" /></label>
      </>}
    </>
  );
}

/** ETFs and shares are both bought on NSE by quantity. */
const EtfAmounts = () => (
  <>
    <label>Quantity<input name="units" type="number" min="0.000001" step="0.000001" required /></label>
    <label>Price paid<input name="price" type="number" min="0.0001" step="0.0001" required /></label>
    <label>Date you bought<input name="purchase_date" type="date" required /></label>
    <label>Total paid (optional)<input name="invested_amount" type="number" min="0" step="0.01" placeholder="Quantity × price" /></label>
  </>
);

/** With `holding`, adds another purchase of it; otherwise starts by choosing what was bought. */
export function AddHolding({ holding }: { holding?: Pick<Holding, "instrumentType" | "code" | "name" | "short_name" | "category"> }) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const label = holding ? "Add purchase" : "Add investment";
  return (
    <>
      <button className="button add" onClick={() => setOpen(true)} aria-label={label}><Plus size={18} /><span>{label}</span></button>
      {open ? <Dialog title={holding ? `Add to ${holding.short_name}` : label} onClose={close}>{holding ? (
        <ActionForm action={addPurchase} submit="Add purchase" onDone={close} onCancel={close} className="form">
          <input type="hidden" name="kind" value={holding.instrumentType} />
          {(["code", "name", "short_name", "category"] as const).map((field) => <input key={field} type="hidden" name={field} value={holding[field]} />)}
          {holding.instrumentType === "etf" ? <EtfAmounts /> : <FundAmounts />}
        </ActionForm>
      ) : <NewHolding onDone={close} />}</Dialog> : null}
    </>
  );
}

function NewHolding({ onDone }: { onDone: () => void }) {
  const [kind, setKind] = useState<Kind | "share">("mutual_fund");
  const [fund, setFund] = useState<SchemeMatch | null>(null);
  return (
    <>
      <div className="segmented" role="group" aria-label="Type">
        <button type="button" aria-pressed={kind === "mutual_fund"} onClick={() => setKind("mutual_fund")}>Mutual fund</button>
        <button type="button" aria-pressed={kind === "etf"} onClick={() => setKind("etf")}>ETF</button>
        <button type="button" aria-pressed={kind === "share"} onClick={() => setKind("share")}>Share</button>
      </div>
      {kind !== "mutual_fund" ? (
        <ActionForm key={kind} action={addPurchase} submit="Add investment" onDone={onDone} onCancel={onDone} className="form">
          <input type="hidden" name="kind" value="etf" />
          <label className="wide">Full name<input name="name" placeholder={kind === "share" ? "Tata Consultancy Services" : "Nippon India ETF Nifty BeES"} minLength={2} required /></label>
          <label>NSE symbol<input name="code" placeholder={kind === "share" ? "TCS" : "NIFTYBEES"} autoCapitalize="characters" required /></label>
          <label>Name to show<input name="short_name" placeholder={kind === "share" ? "TCS" : "Nifty BeES"} minLength={2} required /></label>
          <EtfAmounts />
          {kind === "share" ? <input type="hidden" name="category" value="Shares" /> : <label className="wide">Category<select name="category" defaultValue="Index">{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>}
        </ActionForm>
      ) : !fund ? <FundSearch onPick={setFund} /> : (
        <ActionForm key="fund" action={addPurchase} submit="Add investment" onDone={onDone} onCancel={onDone} className="form">
          <input type="hidden" name="kind" value="mutual_fund" />
          <input type="hidden" name="code" value={fund.code} />
          <input type="hidden" name="name" value={fund.name} />
          <p className="picked wide"><span>{fund.name}</span><button type="button" className="quiet-button" onClick={() => setFund(null)}>Change</button></p>
          <FundAmounts />
          <label>Name to show<input name="short_name" defaultValue={shortName(fund.name)} minLength={2} required /></label>
          <label>Category<select name="category" defaultValue={guessCategory(fund.name)}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
        </ActionForm>
      )}
    </>
  );
}
