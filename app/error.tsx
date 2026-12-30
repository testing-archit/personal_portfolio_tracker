"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="shell">
      <section className="message">
        <h1>That didn&apos;t go through</h1>
        <p>Your saved holdings haven&apos;t been lost. Try again, and if you were adding or editing a holding, check its details first.</p>
        <button className="button" onClick={reset}>Try again</button>
      </section>
    </main>
  );
}
