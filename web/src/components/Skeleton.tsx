export function SkeletonList() {
  return (
    <div className="space-y-3" aria-label="Loading events">
      <div className="mb-6 h-56 animate-pulse rounded-[28px] bg-slate-200 dark:bg-white/10" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex gap-3.5 rounded-3xl bg-white p-2.5 ring-1 ring-slate-900/5 dark:bg-white/[0.06] dark:ring-white/10">
          <div className="size-24 shrink-0 animate-pulse rounded-2xl bg-slate-200 dark:bg-white/10" />
          <div className="flex-1 space-y-2 py-2">
            <div className="h-3 w-1/3 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-4 w-5/6 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200 dark:bg-white/10" />
          </div>
        </div>
      ))}
    </div>
  );
}
