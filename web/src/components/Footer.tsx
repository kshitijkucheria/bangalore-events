import type { Meta } from "../types";
import { timeAgo } from "../lib/dates";

export function Footer({ meta, now, offline }: { meta: Meta | null; now: Date; offline: boolean }) {
  if (!meta) return null;
  const sources = Object.entries(meta.sources).filter(([, s]) => s.status !== "disabled");
  return (
    <footer className="mt-8 space-y-1 border-t border-gray-200 pt-4 pb-8 text-center text-xs text-gray-500 dark:border-gray-800 dark:text-gray-400">
      <p>
        Last updated {timeAgo(meta.generated_at, now)}
        {offline && " · offline, showing saved data"}
      </p>
      <p>
        {sources.map(([name, s], i) => (
          <span key={name} title={s.error ?? undefined}>
            {i > 0 && " · "}
            {name} {s.status === "ok" ? "✓" : "✗ failed"} {s.count}
          </span>
        ))}
      </p>
      <p>Personal, non-commercial. Events link to their original pages.</p>
    </footer>
  );
}
