"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { removeGoal, saveGoal } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { daysBetween } from "@/lib/dates";
import { compactInr, friendlyDate, inr } from "@/lib/format";
import { monthlyNeeded } from "@/lib/plan";
import type { Goal } from "@/lib/types";

export type GoalFund = { instrument: string; name: string; value: number; monthly: number };

function Ring({ share, label }: { share: number; label: string }) {
  return (
    <div className="ring" role="progressbar" aria-label={label} aria-valuenow={Math.round(share)} aria-valuemin={0} aria-valuemax={100}>
      <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27" /><circle cx="32" cy="32" r="27" pathLength={100} className="done" style={{ strokeDasharray: `${share} 100` }} /></svg>
      <b>{share.toFixed(share < 10 ? 1 : 0)}%</b>
    </div>
  );
}

/** From today's value to the target, and how much of it is money added rather than growth. */
function Path({ current, target, monthly, rate, months }: { current: number; target: number; monthly: number; rate: number; months: number }) {
  const r = Math.pow(1 + rate / 100, 1 / 12) - 1;
  const top = Math.max(target, current * Math.pow(1 + r, months));
  const steps = Array.from({ length: 31 }, (_, i) => (i / 30) * months);
  const total = (month: number) => current * Math.pow(1 + r, month) + monthly * ((Math.pow(1 + r, month) - 1) / r) * (1 + r);
  const line = (value: (month: number) => number) => steps.map((month, i) => `${i ? "L" : "M"}${(month / months) * 300} ${(74 - (value(month) / top) * 66).toFixed(1)}`).join("");
  return (
    <figure className="goal-path">
      <svg viewBox="0 0 300 74" preserveAspectRatio="none" aria-hidden="true"><path d={`${line(total)}L300 74L0 74Z`} className="grown" /><path d={`${line((month) => current + monthly * month)}L300 74L0 74Z`} className="added" /><path d={line(total)} className="edge" vectorEffect="non-scaling-stroke" /></svg>
      <figcaption><span><i className="added" />Put in</span><span><i className="grown" />Growth</span></figcaption>
    </figure>
  );
}

function timeLeft(months: number) {
  const parts = [[Math.floor(months / 12), "year"], [months % 12, "month"]] as const;
  return parts.filter(([n]) => n).map(([n, unit]) => `${n} ${unit}${n > 1 ? "s" : ""}`).join(" ");
}

export function Goals({ goals, funds, today }: { goals: Goal[]; funds: GoalFund[]; today: string }) {
  const [rate, setRate] = useState(12);
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const { pending, run } = useAction();
  const close = () => setEditing(null);
  return (
    <section className="card">
      <div className="card-head">
        <div><h2>Goals</h2><p>What you&apos;d need to invest each month to get there.</p></div>
        <button className="button" onClick={() => setEditing("new")}><Plus size={16} />Add goal</button>
      </div>
      {goals.length ? <>
        <ul className="goals">
          {goals.map((goal) => {
            const own = funds.filter((fund) => !goal.instruments.length || goal.instruments.includes(fund.instrument));
            const current = own.reduce((sum, fund) => sum + fund.value, 0);
            const lately = own.reduce((sum, fund) => sum + fund.monthly, 0);
            const months = Math.round(daysBetween(today, goal.target_date) / 30.44);
            const share = Math.min(100, (current / goal.target_amount) * 100);
            const needed = months > 0 ? monthlyNeeded(goal.target_amount, current, rate, months) : null;
            return (
              <li key={goal.id}>
                <div className="goal-head"><Ring share={share} label={`Progress to ${goal.name}`} /><div><strong>{goal.name}</strong><p><span className="money">{compactInr(goal.target_amount)}</span> by {friendlyDate(goal.target_date)}</p><p>{months > 0 ? `${timeLeft(months)} left, ` : ""}{goal.instruments.length ? own.map((fund) => fund.name).join(", ") || "no holdings" : "whole portfolio"}</p></div><button className="icon-button" aria-label={`Edit goal ${goal.name}`} title="Edit" onClick={() => setEditing(goal)}><Pencil size={15} /></button><button className="icon-button" aria-label={`Remove goal ${goal.name}`} title="Remove" disabled={pending} onClick={() => run(() => removeGoal(goal.id))}><Trash2 size={15} /></button></div>
                {months > 0 && share < 100 ? <Path current={current} target={goal.target_amount} monthly={needed ?? 0} rate={rate} months={months} /> : null}
                <p className="goal-need">{share >= 100 ? <strong className="up">You&apos;ve reached it</strong> : needed === null ? <strong>The date has passed</strong> : needed === 0 ? <strong>On track without adding more</strong> : <><strong className="money">{inr.format(Math.ceil(needed / 100) * 100)}</strong> a month gets you there</>}</p>
                {needed && share < 100 ? <p className={`goal-pace${lately * 1.1 >= needed ? "" : " behind"}`}>{lately * 1.1 >= needed ? "On track: you" : "Behind: you"} put in <span className="money">{inr.format(lately)}</span> a month lately</p> : null}
              </li>
            );
          })}
        </ul>
        <label className="rate"><span>If investments grow <output>{rate}% a year</output></span><input type="range" min="1" max="20" step="0.5" value={rate} onChange={(event) => setRate(Number(event.target.value))} /></label>
        <p className="hint">Assumes steady growth. Real returns go up and down.</p>
      </> : <p className="hint">Set an amount and a date, such as ₹5 lakh by 2029, to see how close you are.</p>}
      {editing ? (
        <Dialog title={editing === "new" ? "Add a goal" : "Edit goal"} onClose={close}>
          <ActionForm action={saveGoal} submit={editing === "new" ? "Add goal" : "Save"} onDone={close} onCancel={close} className="form">
            {editing !== "new" ? <input type="hidden" name="id" value={editing.id} /> : null}
            <label className="wide">Name<input name="name" defaultValue={editing === "new" ? undefined : editing.name} placeholder="House deposit" maxLength={60} required autoFocus /></label>
            <label>Target amount<input name="target_amount" type="number" min="1" step="1" placeholder="500000" defaultValue={editing === "new" ? undefined : editing.target_amount} required /></label>
            <label>Target date<input name="target_date" type="date" defaultValue={editing === "new" ? undefined : editing.target_date} required /></label>
            {funds.length > 1 ? <fieldset className="wide picks"><legend>Money for this goal</legend>{funds.map((fund) => <label key={fund.instrument} className="check"><input type="checkbox" name="instruments" value={fund.instrument} defaultChecked={editing !== "new" && editing.instruments.includes(fund.instrument)} />{fund.name}</label>)}<p className="hint">Leave all unticked to count everything.</p></fieldset> : null}
          </ActionForm>
        </Dialog>
      ) : null}
    </section>
  );
}
