"use client";

import Link from "next/link";
import { useState } from "react";
import { Bell } from "lucide-react";
import { markSeen } from "@/app/actions";
import { Dialog } from "@/components/dialog";
import type { Notice } from "@/lib/load";
import { shortDate } from "@/lib/format";
import { indiaDate } from "@/lib/dates";

export function Inbox({ notices }: { notices: Notice[] }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const unseen = seen ? 0 : notices.filter((notice) => !notice.seen_at).length;
  function show() {
    setOpen(true);
    if (unseen) { markSeen().catch(() => {}); setSeen(true); }
    navigator.clearAppBadge?.().catch(() => {});
  }
  return (
    <>
      <button className="icon-button inbox" onClick={show} aria-label={unseen ? `Updates, ${unseen} new` : "Updates"} title="Updates"><Bell size={18} />{unseen ? <i>{Math.min(9, unseen)}</i> : null}</button>
      {open ? <Dialog title="Updates" onClose={() => setOpen(false)}>
        {notices.length ? <ul className="lines notices">{notices.map((notice) => <li key={notice.id}><Link href={notice.link} onClick={() => setOpen(false)}><strong>{notice.title}</strong><small>{notice.body}</small></Link><time dateTime={notice.created_at}>{shortDate(indiaDate(new Date(notice.created_at)))}</time></li>)}</ul>
          : <p className="hint">Nothing yet. Milestones, SIP instalments, fund changes and price alerts will show up here.</p>}
      </Dialog> : null}
    </>
  );
}
