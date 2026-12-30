import { createHash } from "node:crypto";

type Kept = { at: number; body: string; status: number; type: string };
type Entry = { kept: Kept | null; pending: Promise<Kept | null> | null };
// Shared by the proxy and the pages, which are separate bundles in one process.
const memory: Map<string, Entry> = ((globalThis as { quickReplies?: Map<string, Entry> }).quickReplies ??= new Map());

const MOST = 200;
/** Market data, the same for everyone. Never add a table that holds anything about a person. */
const PUBLIC = /\/rest\/v1\/(prices|fund_details|fund_events|fund_ranks)\?/;

const reply = ({ body, status, type }: Kept) => new Response(body, { status, headers: { "content-type": type } });

/**
 * Remembers two kinds of answer that every page asks for: who a sign-in token belongs to (for a
 * minute, by token), and market data (for two minutes, by address). Older market data, up to ten
 * minutes, is shown at once while a new copy is fetched.
 */
export async function quickFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const url = String(input instanceof Request ? input.url : input);
  const method = init?.method ?? (input instanceof Request ? input.method : "GET");
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  const token = createHash("sha256").update(headers.get("authorization") ?? "").digest("hex");
  if (url.includes("/auth/v1/") && method !== "GET") memory.delete(`who ${token}`); // Signing out, for one.
  const who = method === "GET" && url.endsWith("/auth/v1/user");
  if (!who && !(method === "GET" && PUBLIC.test(url))) return fetch(input, init);

  const key = who ? `who ${token}` : `${headers.get("accept")} ${url}`;
  const entry = memory.get(key) ?? { kept: null, pending: null };
  // Last used goes last, so the ones nobody needs are dropped first.
  memory.delete(key);
  memory.set(key, entry);
  if (memory.size > MOST) memory.delete(memory.keys().next().value!);

  const age = entry.kept ? Date.now() - entry.kept.at : Infinity;
  if (age < (who ? 60_000 : 120_000)) return reply(entry.kept!);
  let failed: Response | null = null;
  entry.pending ??= (async () => {
    try {
      // Without the caller's own signal: others may be waiting for this answer too.
      const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(10_000) });
      if (!response.ok) { failed = response; return null; }
      return (entry.kept = { at: Date.now(), body: await response.text(), status: response.status, type: response.headers.get("content-type") ?? "application/json" });
    } finally { entry.pending = null; }
  })();
  if (!who && age < 600_000) { entry.pending.catch(() => {}); return reply(entry.kept!); }
  const kept = await entry.pending;
  return kept ? reply(kept) : (failed ?? fetch(input, init));
}
