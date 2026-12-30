export default function Loading() {
  return (
    <main className="shell loading" aria-busy="true" aria-label="Fetching the latest prices">
      <div className="wrap">
        <p>Fetching the latest prices</p>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true"><path d="M0 150 C120 120 180 130 260 100 S420 60 500 140 S640 190 720 120 S880 60 1000 50" pathLength={1} vectorEffect="non-scaling-stroke" /></svg>
      </div>
    </main>
  );
}
