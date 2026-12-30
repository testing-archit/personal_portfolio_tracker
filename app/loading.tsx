export default function Loading() {
  return (
    <main className="shell" aria-busy="true" aria-label="Loading your portfolio">
      <header className="topbar"><div className="bar"><span className="brand">Folio</span></div></header>
      <div className="wrap"><div className="skeleton short" /><div className="grid"><div className="skeleton" /><div className="skeleton" /></div><div className="skeleton tall" /></div>
    </main>
  );
}
