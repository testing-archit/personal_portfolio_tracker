"use client";

import { useState } from "react";
import { BellPlus, Trash2 } from "lucide-react";
import { addAlert, removeAlert } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { inrExact } from "@/lib/format";

export type PriceAlert = { id: string; target: number; above: boolean; fired_at: string | null };

export function PriceAlerts({ instrument, name, price, alerts }: { instrument: string; name: string; price: number; alerts: PriceAlert[] }) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useAction();
  const waiting = alerts.filter((alert) => !alert.fired_at).length;
  return (
    <>
      <button className="quiet-button alert-button" onClick={() => setOpen(true)}><BellPlus size={16} />{waiting ? `${waiting} price alert${waiting > 1 ? "s" : ""}` : "Price alert"}</button>
      {open ? (
        <Dialog title={`Price alerts, ${name}`} onClose={() => setOpen(false)}>
          <p className="hint">Checked every evening when new prices arrive. You&apos;ll be told here, on your phone and on Telegram, whichever you&apos;ve turned on.</p>
          {alerts.length ? <ul className="lines">{alerts.map((alert) => <li key={alert.id} className={alert.fired_at ? "faded" : ""}><span className="grow"><strong>{alert.above ? "Above" : "Below"} {inrExact.format(alert.target)}</strong>{alert.fired_at ? <small>Reached</small> : null}</span><button className="icon-button" aria-label="Remove alert" title="Remove" disabled={pending} onClick={() => run(() => removeAlert(alert.id))}><Trash2 size={15} /></button></li>)}</ul> : null}
          <ActionForm action={addAlert} submit="Add alert" onDone={() => setOpen(false)} onCancel={() => setOpen(false)} className="form">
            <input type="hidden" name="instrument" value={instrument} /><input type="hidden" name="name" value={name} />
            <label>Tell me when it goes<select name="side"><option value="above">Above</option><option value="below">Below</option></select></label>
            <label>Price, now {inrExact.format(price)}<input name="target" type="number" min="0.0001" step="0.0001" required /></label>
          </ActionForm>
        </Dialog>
      ) : null}
    </>
  );
}
