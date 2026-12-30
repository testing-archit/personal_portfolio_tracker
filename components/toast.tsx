"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useTransition } from "react";
import { restorePurchases, type Result } from "@/app/actions";

const OFFLINE: Result = { ok: false, message: "Couldn't reach Poonji. Check your connection and try again." };
const ToastContext = createContext<(result: Result) => void>(() => {});

/** Shows what an action did. Lives in the layout, so messages survive moving between pages. */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = useState<(Result & { key: number }) | null>(null);
  const [undoing, startUndo] = useTransition();
  const count = useRef(0);
  const show = useCallback((result: Result) => setToast({ ...result, key: ++count.current }), []);
  useEffect(() => {
    if (!toast || undoing) return;
    const timer = setTimeout(() => setToast(null), toast.undo ? 10000 : toast.ok ? 3500 : 7000);
    return () => clearTimeout(timer);
  }, [toast, undoing]);
  const undo = toast?.undo;
  return (
    <ToastContext value={show}>
      {children}
      <div className="toasts" role="status">
        {toast ? (
          <div key={toast.key} className={toast.ok ? "toast" : "toast bad"}>
            <span>{toast.message}</span>
            {undo ? <button onClick={() => startUndo(async () => show(await restorePurchases(undo).catch(() => OFFLINE)))} disabled={undoing}>Undo</button> : null}
          </div>
        ) : null}
      </div>
    </ToastContext>
  );
}

/** Shows a message without running an action. */
export const useToast = () => useContext(ToastContext);

/** Runs an action, says how it went, and reports whether it worked. */
export function useAction() {
  const show = useContext(ToastContext);
  const [pending, start] = useTransition();
  const run = useCallback((action: () => Promise<Result>, onDone?: () => void) => start(async () => {
    const result = await action().catch(() => OFFLINE);
    show(result);
    if (result.ok) onDone?.();
  }), [show]);
  return { pending, run };
}
