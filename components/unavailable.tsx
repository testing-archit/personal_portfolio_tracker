import { Header } from "@/components/header";

export function Unavailable() {
  return (
    <main className="shell">
      <Header portfolio={{ holdings: [], telegram: "unavailable", settings: {}, notices: [], pushKey: null }} />
      <section className="message"><h1>Your portfolio didn&apos;t load</h1><p>Poonji can&apos;t reach its database. Your holdings are still saved. Refresh in a minute.</p></section>
    </main>
  );
}
