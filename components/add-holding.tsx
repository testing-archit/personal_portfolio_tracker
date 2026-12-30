"use client";

import { useEffect, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useFormStatus } from "react-dom";
import { addEtf, addFund, searchSchemes, type SchemeMatch } from "@/app/actions";
import { SubmitButton } from "@/components/submit-button";

const CATEGORIES = ["Large Cap", "Mid Cap", "Small Cap", "Flexi Cap", "Index", "Gold ETF", "Debt", "Hybrid", "Other"];

function CloseOnSuccess({ onDone }: { onDone: () => void }) {
  const { pending } = useFormStatus();
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) onDone();
    wasPending.current = pending;
  }, [pending, onDone]);
  return null;
}

function shortName(name: string) {
  return name.replace(/\(.*?\)/g, "").split(/\s*-\s*|\s+(?=direct|regular|growth)/i)[0].replace(/\s+fund$/i, "").trim().slice(0, 80);
}

function guessCategory(name: string) {
  const rules: [RegExp, string][] = [[/index|nifty|sensex/i, "Index"], [/small\s*cap/i, "Small Cap"], [/large\s*(&|and)\s*mid/i, "Other"], [/mid\s*cap/i, "Mid Cap"], [/flexi/i, "Flexi Cap"], [/large\s*cap|bluechip/i, "Large Cap"], [/liquid|debt|bond|gilt|duration|overnight/i, "Debt"], [/hybrid|balanced|arbitrage/i, "Hybrid"]];
  return rules.find(([pattern]) => pattern.test(name))?.[1] ?? "Other";
}

function FundSearch({ onPick }: { onPick: (match: SchemeMatch) => void }) {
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

export function AddHolding({ label = "Add investment" }: { label?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [type, setType] = useState<"fund" | "etf">("fund");
  const [fund, setFund] = useState<SchemeMatch | null>(null);
  const [visit, setVisit] = useState(0);

  function show() {
    setFund(null);
    setVisit((count) => count + 1);
    dialog.current?.showModal();
  }
  const [close] = useState(() => () => dialog.current?.close());
  const actions = <div className="dialog-actions"><button type="button" className="quiet-button" onClick={close}>Cancel</button><SubmitButton className="button" pendingLabel="Adding">Add investment</SubmitButton></div>;

  return (
    <>
      <button className="button add" onClick={show} aria-label={label}><Plus size={18} /><span>{label}</span></button>
      <dialog ref={dialog} aria-labelledby="add-title" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
        <div className="dialog-body" key={visit}>
          <div className="dialog-head"><h2 id="add-title">Add an investment</h2><button className="icon-button" aria-label="Close" onClick={close}><X size={18} /></button></div>
          <div className="segmented" role="group" aria-label="Type">
            <button type="button" aria-pressed={type === "fund"} onClick={() => setType("fund")}>Mutual fund</button>
            <button type="button" aria-pressed={type === "etf"} onClick={() => setType("etf")}>ETF</button>
          </div>
          {type === "etf" ? (
            <form action={addEtf} className="form">
              <CloseOnSuccess onDone={close} />
              <label className="wide">Full name<input name="name" placeholder="Nippon India ETF Nifty BeES" minLength={2} required /></label>
              <label>Name to show<input name="short_name" placeholder="Nifty BeES" minLength={2} required /></label>
              <label>Category<select name="category" defaultValue="Index">{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>NSE symbol<input name="symbol" placeholder="NIFTYBEES" autoCapitalize="characters" required /></label>
              <label>Quantity<input name="quantity" type="number" min="0.000001" step="0.000001" required /></label>
              <label>Average price paid<input name="avg_price" type="number" min="0.0001" step="0.0001" required /></label>
              <label>Total paid (optional)<input name="invested_amount" type="number" min="0" step="0.01" placeholder="Quantity × price" /></label>
              {actions}
            </form>
          ) : !fund ? <FundSearch onPick={setFund} /> : (
            <form action={addFund} className="form">
              <CloseOnSuccess onDone={close} />
              <input type="hidden" name="scheme_code" value={fund.code} />
              <input type="hidden" name="name" value={fund.name.slice(0, 180)} />
              <p className="picked wide"><span>{fund.name}</span><button type="button" className="quiet-button" onClick={() => setFund(null)}>Change</button></p>
              <label>Amount invested<input name="invested_amount" type="number" min="1" step="0.01" placeholder="25000" required autoFocus /></label>
              <label>Date you bought<input name="purchase_date" type="date" required /></label>
              <label>Name to show<input name="short_name" defaultValue={shortName(fund.name)} minLength={2} required /></label>
              <label>Category<select name="category" defaultValue={guessCategory(fund.name)}>{CATEGORIES.map((category) => <option key={category}>{category}</option>)}</select></label>
              <label>Units (optional)<input name="units" type="number" min="0" step="0.000001" placeholder="Estimated if blank" /></label>
              <label>Purchase NAV (optional)<input name="purchase_nav" type="number" min="0" step="0.0001" placeholder="Estimated if blank" /></label>
              {actions}
            </form>
          )}
        </div>
      </dialog>
    </>
  );
}
