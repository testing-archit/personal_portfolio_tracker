"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { removeEntry, saveRecord } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import type { KeptRecord } from "@/lib/types";
import { CardHead } from "@/components/card-head";

export function Records({ records }: { records: KeptRecord[] }) {
  const [editing, setEditing] = useState<KeptRecord | "new" | null>(null);
  const { pending, run } = useAction();
  const close = () => setEditing(null);
  const was = editing === "new" ? null : editing;
  return (
    <section className="card">
      <CardHead title="Folios and nominees" note="What your family would need to find everything. Only you can see this list."><button className="button" onClick={() => setEditing("new")}><Plus size={16} />Add</button></CardHead>
      {records.length ? (
        <ul className="lines">
          {records.map((record) => (
            <li key={record.id}>
              <span className="grow"><strong>{record.title}{record.reference ? <span className="muted money"> {record.reference}</span> : null}</strong><small>{record.nominee ? `Nominee: ${record.nominee}` : "No nominee recorded"}{record.note ? `. ${record.note}` : ""}</small></span>
              <button className="icon-button" aria-label={`Edit ${record.title}`} title="Edit" onClick={() => setEditing(record)}><Pencil size={15} /></button>
              <button className="icon-button" aria-label={`Remove ${record.title}`} title="Remove" disabled={pending} onClick={() => run(() => removeEntry("records", record.id))}><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="hint">Folio numbers, demat accounts, bank accounts, insurance: where each one is and who the nominee is.</p>}
      {editing ? (
        <Dialog title={was ? was.title : "Add a record"} onClose={close}>
          <ActionForm action={saveRecord} submit="Save" onDone={close} onCancel={close} className="form">
            {was ? <input type="hidden" name="id" value={was.id} /> : null}
            <label className="wide">What is it?<input name="title" maxLength={100} defaultValue={was?.title} placeholder="ICICI Prudential folio" required autoFocus /></label>
            <label>Folio or account number<input name="reference" maxLength={100} defaultValue={was?.reference} autoComplete="off" /></label>
            <label>Nominee<input name="nominee" maxLength={100} defaultValue={was?.nominee} /></label>
            <label className="wide">Note<input name="note" maxLength={500} defaultValue={was?.note} placeholder="Papers are in the blue file" /></label>
            <p className="hint wide">Don&apos;t put passwords or PINs here.</p>
          </ActionForm>
        </Dialog>
      ) : null}
    </section>
  );
}
