import { AcceptInvite } from "@/components/sharing";
import { Logo } from "@/components/logo";

export const metadata = { title: "Family invitation", referrer: "no-referrer" as const };

export default async function JoinPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main className="shell"><section className="message join">
      <p className="brand big"><Logo full size={44} /></p>
      <h1>You&apos;ve been invited</h1>
      <p>Someone in your family wants to share their portfolio with you. You&apos;ll see it next to yours. They won&apos;t see yours unless you invite them too.</p>
      <AcceptInvite token={token} />
    </section></main>
  );
}
