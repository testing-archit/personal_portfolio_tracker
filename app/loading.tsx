import { Logo } from "@/components/logo";

export default function Loading() {
  return (
    <main className="shell" aria-busy="true" aria-label="Loading your portfolio">
      <header className="topbar"><div className="bar"><span className="brand"><Logo drop /></span></div></header>
      <div className="wrap"><div className="skeleton" /><div className="skeleton tall" /></div>
    </main>
  );
}
