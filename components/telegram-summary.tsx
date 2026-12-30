"use client";

import { useEffect, useState } from "react";
import { finishTelegram, startTelegram, stopTelegram } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";

export function TelegramSummary({ on, onClose }: { on: boolean; onClose: () => void }) {
  const { pending, run } = useAction();
  const [link, setLink] = useState<string | null | undefined>(undefined);
  useEffect(() => {
    if (!on) startTelegram().then((result) => setLink(result?.link ?? null), () => setLink(null));
  }, [on]);
  return (
    <Dialog title="Evening summary" onClose={onClose}>
      <p className="hint">Once each day&apos;s NAVs are in, Telegram sends you your total, the day&apos;s change and how each holding moved. You can also ask the bot about your holdings any time. Those figures pass through Telegram.</p>
      {on ? <div className="form-actions"><button className="quiet-button" onClick={onClose}>Close</button><button className="button danger" disabled={pending} onClick={() => run(stopTelegram, onClose)}>Turn off</button></div>
        : link === null ? <p className="form-error" role="alert">Telegram isn&apos;t answering. Close this and try again in a minute.</p>
        : <>
          <ol className="steps"><li>{link ? <a href={link} target="_blank" rel="noreferrer">Open the Poonji bot in Telegram</a> : "Getting your link"}</li><li>Press <b>Start</b> there.</li><li>Come back and press Finish.</li></ol>
          <div className="form-actions"><button className="quiet-button" onClick={onClose}>Cancel</button><button className="button" disabled={pending || !link} onClick={() => run(finishTelegram, onClose)}>Finish</button></div>
        </>}
    </Dialog>
  );
}
