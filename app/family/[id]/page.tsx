import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/header";
import { SharedView } from "@/components/shared-view";
import { Unavailable } from "@/components/unavailable";
import { loadFamily } from "@/lib/family";
import { loadPortfolio } from "@/lib/load";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function FamilyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const [portfolio, family] = await Promise.all([loadPortfolio(supabase), loadFamily(supabase)]);
  if (!portfolio) return <Unavailable />;
  const member = family.find((item) => item.id === id);
  if (!member) notFound();
  return (
    <main className="shell">
      <Header portfolio={portfolio} away="wealth" />
      <div className="wrap">
        <div className="page-head"><Link className="back" href="/wealth"><ArrowLeft size={16} />Net worth</Link><div className="title"><h1>{member.name}</h1></div></div>
        <SharedView portfolio={member.portfolio} />
      </div>
    </main>
  );
}
