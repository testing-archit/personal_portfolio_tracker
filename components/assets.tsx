"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { removeEntry, saveAsset } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { friendlyDate, inr } from "@/lib/format";
import type { Asset, AssetKind } from "@/lib/types";
import { KINDS } from "@/lib/wealth";
import { CardHead } from "@/components/card-head";

export type Valued = Asset & { value: number | null; ends: string | null };

function Fields({ asset, today }: { asset: Asset | null; today: string }) {
  const [kind, setKind] = useState<AssetKind>(asset?.kind ?? "fd");
  const has = { rate: ["fd", "ppf", "epf", "property", "loan", "other"].includes(kind), end: kind === "fd", emi: kind === "loan" };
  return (
    <>
      {asset ? <input type="hidden" name="id" value={asset.id} /> : null}
      <label>What is it?<select name="kind" value={kind} onChange={(event) => setKind(event.target.value as AssetKind)}>{Object.entries(KINDS).map(([id, item]) => <option key={id} value={id}>{item.name}</option>)}</select></label>
      <label>Name<input name="name" maxLength={80} defaultValue={asset?.name} placeholder={KINDS[kind].name} /></label>
      {kind === "gold" ? <label>Weight in grams<input name="grams" type="number" min="0.001" step="0.001" defaultValue={asset?.grams ?? undefined} required /></label>
        : <label>{kind === "fd" ? "Amount deposited" : kind === "loan" ? "Still owed" : kind === "property" ? "Worth now" : "Balance"}<input name="amount" type="number" min="0" step="0.01" defaultValue={asset?.amount ?? undefined} required /></label>}
      {kind === "gold" ? null : <label>{kind === "fd" ? "Deposited on" : "As on"}<input name="as_of" type="date" max={today} defaultValue={asset?.as_of ?? today} required /></label>}
      {has.rate ? <label>{kind === "property" ? "Growth a year, % (optional)" : "Interest a year, %"}<input name="rate" type="number" min="0" max="60" step="0.01" defaultValue={asset?.rate ?? (kind === "ppf" ? 7.1 : undefined)} key={kind} required={kind === "fd" || kind === "loan"} /></label> : null}
      {has.end ? <label>Matures on<input name="end_date" type="date" defaultValue={asset?.end_date ?? undefined} /></label> : null}
      {has.emi ? <label>Monthly instalment (EMI)<input name="emi" type="number" min="0" step="0.01" defaultValue={asset?.emi ?? undefined} /></label> : null}
      <p className="hint wide">{KINDS[kind].hint}.</p>
    </>
  );
}

export function Assets({ assets, today }: { assets: Valued[]; today: string }) {
  const [editing, setEditing] = useState<Asset | "new" | null>(null);
  const { pending, run } = useAction();
  const close = () => setEditing(null);
  const note = (asset: Valued) => asset.kind === "gold" ? `${asset.grams} g` : asset.kind === "loan" ? (asset.ends ? `${asset.rate ?? 0}%, ends ${friendlyDate(asset.ends)}` : `${asset.rate ?? 0}%`) : [asset.rate ? `${asset.rate}%` : "", asset.end_date ? `${asset.end_date < today ? "matured" : "matures"} ${friendlyDate(asset.end_date)}` : asset.rate ? "" : `as on ${friendlyDate(asset.as_of)}`].filter(Boolean).join(", ");
  return (
    <section className="card">
      <CardHead title="Everything else" note="Deposits, provident fund, NPS, gold, property and loans."><button className="button" onClick={() => setEditing("new")}><Plus size={16} />Add</button></CardHead>
      {assets.length ? (
        <ul className="lines">
          {assets.map((asset) => (
            <li key={asset.id}>
              <span className="kind-dot" style={{ background: KINDS[asset.kind].color }} />
              <span className="grow"><strong>{asset.name}</strong><small>{asset.name === KINDS[asset.kind].name ? "" : `${KINDS[asset.kind].name}, `}{note(asset)}</small></span>
              <strong className="money">{asset.value === null ? "No price" : `${asset.kind === "loan" ? "−" : ""}${inr.format(asset.value)}`}</strong>
              <button className="icon-button" aria-label={`Edit ${asset.name}`} title="Edit" onClick={() => setEditing(asset)}><Pencil size={15} /></button>
              <button className="icon-button" aria-label={`Remove ${asset.name}`} title="Remove" disabled={pending} onClick={() => run(() => removeEntry("assets", asset.id))}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="hint">Add what you own and owe outside your funds to see your real total.</p>}
      {editing ? <Dialog title={editing === "new" ? "Add to your net worth" : editing.name} onClose={close}><ActionForm action={saveAsset} submit="Save" onDone={close} onCancel={close} className="form"><Fields asset={editing === "new" ? null : editing} today={today} /></ActionForm></Dialog> : null}
    </section>
  );
}
