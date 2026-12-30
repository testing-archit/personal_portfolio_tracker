"use client";

import { useState } from "react";
import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { changeSip, updateSip } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Badge } from "@/components/badge";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { addDays, addMonths } from "@/lib/dates";
import { friendlyDate, inr, MONTHS } from "@/lib/format";
import { dueDates } from "@/lib/sips";
import type { Sip } from "@/lib/types";
import { CardHead } from "@/components/card-head";

/** Running SIPs, with this month and next as a calendar. */
export function Sips({ sips, today }: { sips: Sip[]; today: string }) {
  const { pending, run } = useAction();
  const [editing, setEditing] = useState<Sip | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const running = sips.filter((sip) => !sip.paused && (!sip.end_date || sip.end_date >= today));
  const first = `${month}-01`;
  const last = addDays(addMonths(first, 1), -1);
  const due = running.flatMap((sip) => dueDates(sip, addDays(first, -1), last).map((item) => ({ ...item, sip })));
  const next = running.flatMap((sip) => dueDates(sip, today, addMonths(today, 2)).slice(0, 1).map((item) => ({ ...item, sip }))).sort((a, b) => a.date.localeCompare(b.date))[0];
  const days = Number(last.slice(8));
  const offset = (new Date(`${first}T12:00:00`).getDay() + 6) % 7;
  const close = () => setEditing(null);

  return (
    <section className="card">
      <CardHead title="SIPs" note={<>{next ? <>Next: <span className="money">{inr.format(next.amount)}</span> into {next.sip.short_name} on {friendlyDate(next.date)}.</> : "Instalments add themselves once their NAV is out."}</>} />
      {!sips.length ? <p className="hint">No SIPs yet. Use Add investment, choose the fund, then Monthly SIP.</p> : (
        <div className="sip-layout">
          <ul className="lines">
            {sips.map((sip) => (
              <li key={sip.id} className={sip.paused ? "faded" : ""}>
                <Badge name={sip.short_name} category={sip.category} />
                <span className="grow"><strong>{sip.short_name}</strong><small><span className="money">{inr.format(sip.amount)}</span> on day {Number(sip.start_date.slice(8))}{sip.step_up ? `, up ${sip.step_up}% a year` : ""}{sip.paused ? ", paused" : ""}</small></span>
                <button className="icon-button" title="Edit" aria-label={`Edit SIP, ${sip.short_name}`} onClick={() => setEditing(sip)}><Pencil size={15} /></button>
                <button className="icon-button" title={sip.paused ? "Resume" : "Pause"} aria-label={`${sip.paused ? "Resume" : "Pause"} SIP, ${sip.short_name}`} disabled={pending} onClick={() => run(() => changeSip(sip.id, sip.paused ? "resume" : "pause"))}>{sip.paused ? <Play size={15} /> : <Pause size={15} />}</button>
                <button className="icon-button" title="Remove" aria-label={`Remove SIP, ${sip.short_name}`} disabled={pending} onClick={() => run(() => changeSip(sip.id, "remove"))}><Trash2 size={15} /></button>
              </li>
            ))}
          </ul>
          <div className="sip-month">
            <div className="sip-nav"><button className="icon-button" aria-label="Month before" onClick={() => setMonth(addMonths(first, -1).slice(0, 7))}>‹</button><strong>{MONTHS[Number(month.slice(5)) - 1]} {month.slice(0, 4)}</strong><button className="icon-button" aria-label="Month after" onClick={() => setMonth(addMonths(first, 1).slice(0, 7))}>›</button></div>
            <div className="sip-days">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, i) => <span key={i} className="dow">{day}</span>)}
              {Array.from({ length: days }, (_, i) => {
                const date = `${month}-${String(i + 1).padStart(2, "0")}`;
                const here = due.filter((item) => item.date === date);
                return <span key={date} style={i ? undefined : { gridColumnStart: offset + 1 }} className={`${here.length ? "due" : ""} ${date === today ? "today" : ""}`} title={here.map((item) => `${item.sip.short_name}, ${inr.format(item.amount)}`).join("\n") || undefined}>{i + 1}</span>;
              })}
            </div>
            <p className="hint">{due.length ? <><span className="money">{inr.format(due.reduce((sum, item) => sum + item.amount, 0))}</span> in {due.length} instalment{due.length === 1 ? "" : "s"}</> : "Nothing due"}</p>
          </div>
        </div>
      )}
      {editing ? (
        <Dialog title={editing.short_name} onClose={close}>
          <ActionForm action={updateSip} submit="Save" onDone={close} onCancel={close} className="form">
            <input type="hidden" name="id" value={editing.id} />
            <label>First instalment amount<input name="amount" type="number" min="1" step="0.01" defaultValue={editing.amount} required /></label>
            <label>Increase each year, %<input name="step_up" type="number" min="0" max="100" step="0.5" defaultValue={editing.step_up} /></label>
            <label>Ends on (optional)<input name="end_date" type="date" defaultValue={editing.end_date ?? undefined} /></label>
          </ActionForm>
        </Dialog>
      ) : null}
    </section>
  );
}
