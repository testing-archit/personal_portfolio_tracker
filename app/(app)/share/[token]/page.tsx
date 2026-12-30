import { createClient } from "@supabase/supabase-js";
import { Logo } from "@/components/logo";
import { SharedView } from "@/components/shared-view";
import { friendlyDate } from "@/lib/format";
import { indiaDate } from "@/lib/dates";
import { assemble, type Raw } from "@/lib/load";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";
// The address is the secret: keep it out of search engines and out of other sites' logs.
export const metadata = { title: "Shared portfolio", robots: { index: false, follow: false }, referrer: "no-referrer" as const };

/** Read-only, for someone without a login. Never uses the visitor's own session. */
export default async function SharePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const supabase = createClient(supabaseUrl!, supabaseKey!, { auth: { persistSession: false } });
  const { data } = /^[\w-]{20,60}$/.test(token) ? await supabase.rpc("shared_portfolio", { token }) : { data: null };
  const shared = data as { name: string; expires: string; data: Raw } | null;
  if (!shared) return <main className="shell"><section className="message"><h1>This link has ended</h1><p>It may have expired, or been stopped by the person who sent it. Ask them for a new one.</p></section></main>;
  return (
    <main className="shell">
      <header className="topbar"><div className="bar"><span className="brand"><Logo /></span><p className="muted">View only until {friendlyDate(indiaDate(new Date(shared.expires)))}</p></div></header>
      <div className="wrap"><div className="page-head"><div className="title"><h1>{shared.name}</h1></div></div><SharedView portfolio={await assemble(supabase, shared.data)} /></div>
    </main>
  );
}
