"use client";

import { useId, useRef } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";

export type RowAction = { label: string; icon: LucideIcon; act: () => void };

/** What can be done to one row, behind one button so a stray tap never removes anything. Rises from the bottom on phones. */
export function RowMenu({ name, actions, disabled }: { name: string; actions: RowAction[]; disabled?: boolean }) {
  const id = `row-${useId().replace(/[^a-z0-9]/gi, "")}`;
  const menu = useRef<HTMLDivElement>(null);
  function place(event: React.MouseEvent) {
    const box = event.currentTarget.getBoundingClientRect();
    const zoom = document.documentElement.hasAttribute("data-large") ? 1.18 : 1;
    const height = (actions.length * 44 + 50) * zoom;
    const top = box.bottom + height > innerHeight ? box.top - height : box.bottom + 4;
    menu.current!.style.inset = `${top / zoom}px ${(document.documentElement.clientWidth - box.right) / zoom}px auto auto`;
  }
  return (
    <>
      <button type="button" className="icon-button row-more" popoverTarget={id} onClick={place} disabled={disabled} aria-label={`Options for ${name}`} title="Options"><MoreHorizontal size={18} /></button>
      <div id={id} ref={menu} className="menu row-menu" popover="auto">
        <p>{name}</p>
        {actions.map(({ label, icon: Icon, act }) => <button key={label} type="button" onClick={() => { menu.current?.hidePopover(); act(); }}><Icon size={17} />{label}</button>)}
      </div>
    </>
  );
}
