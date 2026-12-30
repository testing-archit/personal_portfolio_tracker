"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { addGoal, removeGoal } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { daysBetween } from "@/lib/dates";
import { compactInr, friendlyDate, inr } from "@/lib/format";
import type { Goal } from "@/lib/types";

/** Monthly amount, invested at the start of each month, that reaches a target. */
function monthlyNeeded(target: number, current: number, rate: number, months: number) {
  const r = Math.pow(1 + rate / 100, 1 / 12) - 1;
  const grown = Math.pow(1 + r, months);
  return Math.max(0, (target - current * grown) / (((grown - 1) / r) * (1 + r)));
}

function timeLeft(months: number) {
  const parts = [[Math.floor(months / 12), "year"], [months % 12, "month"]] as const;
  return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}${n > 1 ? "s" : ""}`).join(" ");
}

export function Goals({ goals, current, today }: { goals: Goal[]; current: number; today: string }) {
  const [rate, setRate] = useState(12);
  const [adding, setAdding] = useState(false);
  const { pending, run } = useAction();
  const close = () => setAdding(false);
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>Goals</h2><p>{goals.length > 1 ? "Each goal is measured against your whole portfolio." : "What you'd need to invest each month to get there."}</p></div>
        <button className="button" onClick={() => setAdding(true)}><Plus size={16} />Add goal</button>
      </div>
      {goals.length ? <>
        <ul className="goals">
          {goals.map((goal) => {
            const months = Math.round(daysBetween(today, goal.target_date) / 30.44);
            const share = Math.min(100, (current / goal.target_amount) * 100);
            const needed = months > 0 ? monthlyNeeded(goal.target_amount, current, rate, months) : null;
            return (
              <li key={goal.id}>
                <div className="goal-head"><strong>{goal.name}</strong><button className="icon-button" aria-label={`Remove goal ${goal.name}`} title="Remove" disabled={pending} onClick={() => run(() => removeGoal(goal.id))}><Trash2 size={15} /></button></div>
                <p><span className="money">{compactInr(goal.target_amount)}</span> by {friendlyDate(goal.target_date)}</p>
                <div className="progress" role="progressbar" aria-label={`Progress to ${goal.name}`} aria-valuenow={Math.round(share)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${share}%` }} /></div>
                <p>{share.toFixed(share < 10 ? 1 : 0)}% there{months > 0 ? `, ${timeLeft(months)} left` : ""}</p>
                <p className="goal-need">{share >= 100 ? <strong className="up">You&apos;ve reached it</strong> : needed === null ? <strong>The date has passed</strong> : needed === 0 ? <strong>On track without adding more</strong> : <><strong className="money">{inr.format(Math.ceil(needed / 100) * 100)}</strong> a month gets you there</>}</p>
              </li>
            );
          })}
        </ul>
        <label className="rate"><span>If investments grow <output>{rate}% a year</output></span><input type="range" min="1" max="20" step="0.5" value={rate} onChange={(event) => setRate(Number(event.target.value))} /></label>
        <p className="hint">Assumes steady growth. Real returns go up and down.</p>
      </> : <p className="hint">Set an amount and a date, such as ₹5 lakh by 2029, to see how close you are.</p>}
      {adding ? (
        <Dialog title="Add a goal" onClose={close}>
          <ActionForm action={addGoal} submit="Add goal" onDone={close} onCancel={close} className="form">
            <label className="wide">Name<input name="name" placeholder="House deposit" maxLength={60} required autoFocus /></label>
            <label>Target amount<input name="target_amount" type="number" min="1" step="1" placeholder="500000" required /></label>
            <label>Target date<input name="target_date" type="date" required /></label>
          </ActionForm>
        </Dialog>
      ) : null}
    </section>
  );
}
