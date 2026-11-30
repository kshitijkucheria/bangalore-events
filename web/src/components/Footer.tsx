import type { Meta } from "../types";
import { timeAgo } from "../lib/dates";

export function Footer({ meta, now, offline }: { meta: Meta | null; now: Date; offline: boolean }) {
  if (!meta) return null;
  const sources = Object.entries(meta.sources).filter(([, s]) => s.status !== "disabled");
  return (
    <footer className="mt-10 space-y-2 pb-[max(2.5rem,env(safe-area-inset-bottom))] text-center text-xs text-slate-500 dark:text-slate-400">
      <div className="flex flex-wrap justify-center gap-1.5">
        {sources.map(([name, s]) => (
          <span
            key={name}
            title={s.error ?? undefined}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium ${
              s.status === "ok"
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200"
                : "bg-rose-100 text-rose-800 dark:bg-rose-400/15 dark:text-rose-200"
            }`}
          >
            <span className={`size-1.5 rounded-full ${s.status === "ok" ? "bg-emerald-500" : "bg-rose-500"}`} />
            {name} · {s.status === "ok" ? s.count : "failed"}
          </span>
        ))}
      </div>
      <p>
        Updated {timeAgo(meta.generated_at, now)}
        {offline && " · offline, showing saved data"}
      </p>
      <p className="opacity-70">Personal, non-commercial · events link to their original pages</p>
    </footer>
  );
}
