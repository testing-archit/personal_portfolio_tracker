"use client";

import { useState } from "react";
import { Check, Copy, Link2, Send, UserPlus, X } from "lucide-react";
import { acceptFamily, createShare, endShare } from "@/app/actions";
import { ActionForm } from "@/components/action-form";
import { Dialog } from "@/components/dialog";
import { useAction } from "@/components/toast";
import { friendlyDate } from "@/lib/format";
import { indiaDate } from "@/lib/dates";
import type { Share } from "@/lib/types";
import { CardHead } from "@/components/card-head";

function Address({ address, family }: { address: string; family: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <p className="hint">{family ? "Send this to one family member who has their own login. It works once, for 7 days." : "Anyone with this link can see your holdings and amounts, but can't change anything. Send it only to someone you trust."} It&apos;s shown only now.</p>
      <p className="address">{address}</p>
      <div className="form-actions"><button className="quiet-button alert-button" onClick={() => navigator.clipboard.writeText(address).then(() => setCopied(true))}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? "Copied" : "Copy"}</button><button className="button" onClick={() => (navigator.share ? navigator.share({ url: address }).catch(() => {}) : open(`https://wa.me/?text=${encodeURIComponent(address)}`, "_blank", "noopener"))}><Send size={16} />Send</button></div>
    </>
  );
}

/** Who can see this portfolio. Seeing each other's takes one invitation each way. */
export function Sharing({ shares, me }: { shares: Share[]; me: string }) {
  const [making, setMaking] = useState<"family" | "link" | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const { pending, run } = useAction();
  const mine = shares.filter((share) => share.user_id === me);
  const known = mine[0]?.owner_name;
  const close = () => { setMaking(null); setAddress(null); };
  const describe = (share: Share) => share.kind === "family" ? (share.viewer_id ? "Can see your funds and shares" : `Invitation, open until ${friendlyDate(indiaDate(new Date(share.expires_at)))}`) : `View-only link until ${friendlyDate(indiaDate(new Date(share.expires_at)))}`;
  return (
    <section className="card">
      <CardHead title="Who can see yours" note="Only funds, ETFs and shares are shared. Your other assets, records and goals stay private." />
      {mine.length ? <ul className="lines">{mine.map((share) => <li key={share.id}><span className="grow"><strong>{share.kind === "family" ? share.viewer_name ?? "Family invitation" : "Anyone with the link"}</strong><small>{describe(share)}</small></span><button className="quiet-button" disabled={pending} onClick={() => run(() => endShare(share.id))}>Stop</button></li>)}</ul> : <p className="hint">Nobody but you.</p>}
      <div className="form-actions left"><button className="button" onClick={() => setMaking("family")}><UserPlus size={16} />Invite family</button><button className="quiet-button alert-button" onClick={() => setMaking("link")}><Link2 size={16} />View-only link</button></div>
      {making ? (
        <Dialog title={making === "family" ? "Invite a family member" : "View-only link"} onClose={close}>
          {address ? <Address address={address} family={making === "family"} /> : (
            <ActionForm submit="Make the link" onCancel={close} className="form" action={async (form) => { const result = await createShare(form); if (result.path) setAddress(location.origin + result.path); return result; }}>
              <input type="hidden" name="kind" value={making} />
              <label>Your name, as they&apos;ll see it<input name="owner_name" maxLength={40} defaultValue={known} required autoFocus /></label>
              {making === "link" ? <label>Works for<select name="days" defaultValue="7"><option value="1">1 day</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option></select></label> : null}
            </ActionForm>
          )}
        </Dialog>
      ) : null}
    </section>
  );
}

export function LeaveShare({ id, name }: { id: string; name: string }) {
  const { pending, run } = useAction();
  return <button className="icon-button" aria-label={`Stop seeing ${name}'s portfolio`} title="Stop seeing this" disabled={pending} onClick={() => run(() => endShare(id))}><X size={15} /></button>;
}

export function AcceptInvite({ token }: { token: string }) {
  const [done, setDone] = useState(false);
  if (done) return <a className="button" href="/wealth">See your family&apos;s total</a>;
  return <ActionForm action={acceptFamily} submit="Accept" onDone={() => setDone(true)} className="form"><input type="hidden" name="token" value={token} /><label className="wide">Your name, as they&apos;ll see it<input name="my_name" maxLength={40} required autoFocus /></label></ActionForm>;
}
