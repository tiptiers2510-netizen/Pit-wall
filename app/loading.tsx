export default function Loading() {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <div className="h-14 animate-pulse rounded-panel border border-line bg-panel" />
      <div className="grid gap-3 md:grid-cols-2">
        <div className="h-64 animate-pulse rounded-panel border border-line bg-panel" />
        <div className="h-64 animate-pulse rounded-panel border border-line bg-panel" />
      </div>
      <p className="text-center text-2xs uppercase tracking-label text-dim">Loading pit wall…</p>
    </div>
  );
}
