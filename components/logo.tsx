import { APP_BY, APP_NAME, COIN, MARK } from "@/lib/brand";

export function Mark({ size = 28, drop = false }: { size?: number; drop?: boolean }) {
  return (
    <svg className={drop ? "mark drop" : "mark"} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="14.4" fill="var(--brand)" />
      <path d={MARK} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="32" cy="18" r="7" fill={COIN} />
    </svg>
  );
}

/** The mark and the name. `full` adds who made it. */
export const Logo = ({ full, size, drop }: { full?: boolean; size?: number; drop?: boolean }) => (
  <><Mark size={size} drop={drop} /><span>{APP_NAME}{full ? <small>{APP_BY}</small> : null}</span></>
);
