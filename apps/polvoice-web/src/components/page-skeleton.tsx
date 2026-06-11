const SKELETON_KEYS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

export function PageSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="mx-auto max-w-5xl animate-pulse space-y-4 px-6 py-10">
      <div className="h-8 w-48 rounded-lg bg-[var(--pv-bg-secondary)]" />
      <div className="h-4 w-full max-w-xl rounded bg-[var(--pv-bg-secondary)]" />
      {SKELETON_KEYS.slice(0, rows).map((key) => (
        <div key={key} className="h-24 rounded-lg bg-[var(--pv-bg-secondary)]" />
      ))}
    </div>
  );
}
