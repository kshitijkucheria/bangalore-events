import type { EventItem } from "../types";
import { DAY, dayKey, istParts, monthShort, startOfIstDay, weekdayShort } from "../lib/dates";
import { overlaps, type Filters } from "../lib/filters";

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  events: EventItem[]; // already matching the non-date filters
  now: Date;
}

const DAYS = 14;

const chip = (active: boolean) =>
  `shrink-0 rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap transition active:scale-95 ${
    active
      ? "bg-slate-900 text-white shadow-md dark:bg-white dark:text-slate-900"
      : "bg-white text-slate-700 ring-1 ring-slate-900/10 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10"
  }`;

export function DateStrip({ filters: f, onChange, events, now }: Props) {
  const days = Array.from({ length: DAYS }, (_, i) => {
    const start = startOfIstDay(now, i);
    const end = new Date(start.getTime() + DAY);
    const count = events.filter((e) => overlaps(e, i === 0 ? now : start, end)).length;
    return { i, start, key: dayKey(start), count };
  });

  const isActive = (i: number, key: string) =>
    f.day ? f.day === key : (i === 0 && f.range === "today") || (i === 1 && f.range === "tomorrow");

  const pick = (i: number, key: string) => {
    if (isActive(i, key)) onChange({ ...f, range: "all", day: "" });
    else if (i === 0) onChange({ ...f, range: "today", day: "" });
    else if (i === 1) onChange({ ...f, range: "tomorrow", day: "" });
    else onChange({ ...f, day: key });
  };

  return (
    <div className="space-y-3">
      <div className="no-scrollbar -mx-4 flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pt-1 pb-2" role="group" aria-label="Pick a day">
        {days.map(({ i, start, key, count }) => {
          const active = isActive(i, key);
          const label = i === 0 ? "Today" : i === 1 ? "Tmrw" : weekdayShort(start);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => pick(i, key)}
              className={`flex w-[58px] shrink-0 snap-start flex-col items-center rounded-2xl py-2.5 transition active:scale-95 ${
                active
                  ? "bg-linear-to-b from-indigo-500 to-purple-600 text-white shadow-lg shadow-indigo-500/30"
                  : count
                    ? "bg-white text-slate-800 ring-1 ring-slate-900/10 dark:bg-white/10 dark:text-slate-100 dark:ring-white/10"
                    : "bg-white/50 text-slate-400 ring-1 ring-slate-900/5 dark:bg-white/[0.03] dark:text-slate-500 dark:ring-white/5"
              }`}
            >
              <span className="text-[11px] font-semibold uppercase opacity-80">{label}</span>
              <span className="text-xl leading-tight font-extrabold">{istParts(start).day}</span>
              <span className="text-[10px] font-medium opacity-70">{monthShort(start)}</span>
              <span className="mt-1 flex h-1.5 gap-0.5">
                {Array.from({ length: Math.min(count, 3) }, (_, j) => (
                  <span key={j} className={`size-1.5 rounded-full ${active ? "bg-white" : "bg-indigo-500 dark:bg-indigo-400"}`} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Date range">
        {(
          [
            ["all", "All upcoming"],
            ["weekend", "This weekend"],
            ["week", "Next 7 days"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={!f.day && f.range === id}
            className={chip(!f.day && f.range === id)}
            onClick={() => onChange({ ...f, range: id, day: "" })}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
