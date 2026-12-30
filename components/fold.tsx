import { ChevronDown } from "lucide-react";

/** A card that shows its answer in one line, and the working when it's opened. */
export function Fold({ title, note, value, children }: { title: string; note?: React.ReactNode; value?: React.ReactNode; children: React.ReactNode }) {
  return (
    <details className="card fold">
      <summary><span className="grow"><h2>{title}</h2>{note ? <p>{note}</p> : null}</span>{value ? <strong>{value}</strong> : null}<ChevronDown size={18} aria-hidden="true" /></summary>
      <div className="fold-body">{children}</div>
    </details>
  );
}
