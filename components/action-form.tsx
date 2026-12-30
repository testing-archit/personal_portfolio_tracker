"use client";

import { Loader2 } from "lucide-react";
import type { Result } from "@/app/actions";
import { useAction } from "@/components/toast";

type Props = { action: (form: FormData) => Promise<Result>; submit: string; onDone?: () => void; onCancel?: () => void; className?: string; children: React.ReactNode };

/** A form that keeps what was typed when saving fails. */
export function ActionForm({ action, submit, onDone, onCancel, className, children }: Props) {
  const { pending, run } = useAction();
  return (
    <form className={className} onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); run(() => action(form), onDone); }}>
      {children}
      <div className="form-actions">
        {onCancel ? <button type="button" className="quiet-button" onClick={onCancel}>Cancel</button> : null}
        <button className="button" disabled={pending} aria-busy={pending}>{pending ? <Loader2 size={16} className="spin" /> : null}{submit}</button>
      </div>
    </form>
  );
}
