"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { removeHolding, removePurchases, removeSale, addSale, updatePurchase } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { AddHolding } from "@/components/add-holding";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { friendlyDate, inr, inrExact, signedInr, signedPercent, tone } from "@/lib/format";
import type { Holding, Purchase } from "@/lib/types";
import { CardHead } from "@/components/card-head";

export function Purchases({ holding }: { holding: Holding }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [editing, setEditing] = useState<Purchase | null>(null);
  const [selling, setSelling] = useState(false);
  const isFund = holding.instrumentType === "mutual_fund";
  const only = holding.purchases.length === 1 && !holding.sales.length;
  const close = () => setEditing(null);

  function remove(purchase: Purchase) {
    run(() => removePurchases(holding.instrumentType, [purchase.id], only ? holding.short_name : "Purchase"), only ? () => router.push("/") : undefined);
  }

  return (
    <section className="card table-card">
      <CardHead title={<>Purchases ({holding.purchases.length})</>}><div className="tools">{holding.units ? <button className="quiet-button" onClick={() => setSelling(true)}>Record a sale</button> : null}<AddHolding holding={holding} /></div></CardHead>
      <table>
        <thead><tr><th>Date</th><th>Invested</th><th className="c-invested">Units</th><th className="c-invested">{isFund ? "NAV" : "Price"} paid</th><th className="c-move">Value now</th><th>Returns</th><th><span className="sr-only">Edit or remove</span></th></tr></thead>
        <tbody>
          {holding.purchases.map((purchase) => {
            const gain = purchase.value - purchase.amount;
            const colour = tone(gain);
            const when = purchase.date ? friendlyDate(purchase.date) : "No date";
            return (
              <tr key={purchase.id}>
                <td>{purchase.date ? when : <button className="link-button flush" onClick={() => setEditing(purchase)}>Add date</button>}</td>
                <td className="money">{inr.format(purchase.amount)}</td>
                <td className="c-invested money">{purchase.units ? `${purchase.estimated ? "about " : ""}${purchase.units.toLocaleString("en-IN", { maximumFractionDigits: 3 })}` : "Unknown"}</td>
                <td className="c-invested">{purchase.price ? inrExact.format(purchase.price) : "Unknown"}</td>
                <td className="c-move money">{inr.format(purchase.value)}</td>
                <td className={colour}><span className="money">{signedInr(gain)}</span><small className={colour}>{signedPercent((gain / purchase.amount) * 100)}</small></td>
                <td className="row-actions">
                  <button className="icon-button" aria-label={`Edit purchase, ${when}`} title="Edit" onClick={() => setEditing(purchase)}><Pencil size={15} /></button>
                  <button className="icon-button" aria-label={`Remove purchase, ${when}`} title="Remove" disabled={pending} onClick={() => remove(purchase)}><Trash2 size={15} /></button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {holding.isEstimated ? <p className="nothing">Units marked &ldquo;about&rdquo; come from that day&apos;s NAV. Edit a purchase to enter the exact units, or import your statement from the menu.</p> : null}
      {editing ? (
        <Dialog title="Edit purchase" onClose={close}>
          <ActionForm action={updatePurchase} submit="Save" onDone={close} onCancel={close} className="form">
            <input type="hidden" name="kind" value={holding.instrumentType} />
            <input type="hidden" name="id" value={editing.id} />
            <label>Date you bought<input name="purchase_date" type="date" defaultValue={editing.date ?? undefined} required /></label>
            <label>Amount invested<input name="invested_amount" type="number" min="1" step="0.01" defaultValue={editing.original.amount} required /></label>
            <label>{isFund ? "Units (optional)" : "Quantity"}<input name="units" type="number" min="0" step="0.000001" defaultValue={editing.estimated ? undefined : (editing.original.units ?? undefined)} placeholder={editing.original.units?.toFixed(3)} required={!isFund} /></label>
            <label>{isFund ? "NAV you paid (optional)" : "Price paid"}<input name="price" type="number" min="0" step="0.0001" defaultValue={editing.estimated ? undefined : (editing.price ?? undefined)} placeholder={editing.price?.toFixed(4)} required={!isFund} /></label>
          </ActionForm>
        </Dialog>
      ) : null}
      {selling ? (
        <Dialog title={`Record a sale of ${holding.short_name}`} onClose={() => setSelling(false)}>
          <SaleForm holding={holding} onDone={() => setSelling(false)} />
        </Dialog>
      ) : null}
    </section>
  );
}

function SaleForm({ holding, onDone }: { holding: Holding; onDone: () => void }) {
  const [everything, setEverything] = useState(false);
  const isFund = holding.instrumentType === "mutual_fund";
  return (
    <ActionForm action={addSale} submit="Record sale" onDone={onDone} onCancel={onDone} className="form">
      <input type="hidden" name="instrument" value={holding.instrument} />
      <label>Date you sold<input name="sale_date" type="date" required /></label>
      <label>{isFund ? "NAV you got" : "Price you got"}<input name="price" type="number" min="0" step="0.0001" placeholder={holding.price?.toFixed(4)} required /></label>
      <label>{isFund ? "Units sold" : "Quantity sold"}<input name="units" type="number" min="0" step="0.000001" required={!everything} disabled={everything} placeholder={holding.units?.toFixed(3)} /></label>
      <label className="check sell-all"><input type="checkbox" name="everything" checked={everything} onChange={(event) => setEverything(event.target.checked)} />Sold all of it</label>
      <p className="hint wide">Units come out of your oldest purchases first, the way tax is worked out. Nothing is sold for real: this only records it.</p>
    </ActionForm>
  );
}

export function Sales({ holding }: { holding: Holding }) {
  const { pending, run } = useAction();
  if (!holding.sales.length) return null;
  return (
    <section className="card table-card">
      <CardHead title={<>Sales ({holding.sales.length})</>} />
      <table>
        <thead><tr><th>Date</th><th className="c-invested">Units</th><th className="c-invested">Price</th><th>Received</th><th>Gain</th><th><span className="sr-only">Remove</span></th></tr></thead>
        <tbody>{holding.sales.map((sale) => {
          const parts = holding.sold.filter((item) => item.saleId === sale.id);
          const received = parts.reduce((sum, item) => sum + item.proceeds, 0);
          const gain = received - parts.reduce((sum, item) => sum + item.cost, 0);
          return (
            <tr key={sale.id}>
              <td>{friendlyDate(sale.sale_date)}</td>
              <td className="c-invested money">{sale.units.toLocaleString("en-IN", { maximumFractionDigits: 3 })}</td>
              <td className="c-invested">{inrExact.format(sale.price)}</td>
              <td className="money">{inr.format(received)}</td>
              <td className={tone(gain)}><span className="money">{signedInr(gain)}</span></td>
              <td className="row-actions"><button className="icon-button" aria-label={`Remove sale, ${friendlyDate(sale.sale_date)}`} title="Remove" disabled={pending} onClick={() => run(() => removeSale(sale.id))}><Trash2 size={15} /></button></td>
            </tr>
          );
        })}</tbody>
      </table>
    </section>
  );
}

export function RemoveHolding({ holding }: { holding: Holding }) {
  const router = useRouter();
  const { pending, run } = useAction();
  return <button className="link-button down" disabled={pending} onClick={() => run(() => removeHolding(holding.instrumentType, holding.code, holding.short_name), () => router.push("/"))}>Remove this holding</button>;
}
