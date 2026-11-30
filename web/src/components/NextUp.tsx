import type { EventItem } from "../types";
import { fmtCountdown, fmtEventTime } from "../lib/dates";
import { CATEGORY_META } from "../lib/category";
import { Icon } from "./Icon";
import { placeText } from "./EventCard";

export function NextUp({ event: e, now, onOpen }: { event: EventItem; now: Date; onOpen: (e: EventItem) => void }) {
  const meta = CATEGORY_META[e.category];
  const countdown = fmtCountdown(e, now);
  const live = countdown === "Happening now";

  return (
    <button
      type="button"
      onClick={() => onOpen(e)}
      className={`relative mb-6 block w-full animate-fade-up overflow-hidden rounded-[28px] bg-linear-to-br ${meta.gradient} p-5 text-left text-white shadow-[0_20px_40px_-18px_rgb(79_70_229/0.6)] transition active:scale-[0.98]`}
    >
      <Icon name={e.category} strokeWidth={1.2} className="absolute -right-10 -bottom-12 size-60 opacity-20" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_10%,rgb(255_255_255/0.18),transparent_45%)]" />
      <div className="absolute inset-0 bg-linear-to-t from-black/25 to-transparent" />

      <div className="relative">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/25 px-3 py-1 text-xs font-bold tracking-wide uppercase backdrop-blur">
          {live ? (
            <span className="relative flex size-2">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-white opacity-75" />
              <span className="relative inline-flex size-2 rounded-full bg-white" />
            </span>
          ) : (
            <Icon name="sparkles" className="size-3.5" />
          )}
          {live ? "Happening now" : `Next up · ${countdown}`}
        </span>

        <h2 className="mt-3 line-clamp-3 text-2xl leading-tight font-extrabold tracking-tight drop-shadow-sm">{e.title}</h2>

        <div className="mt-3 space-y-1 text-sm font-medium text-white/90">
          <p className="flex items-center gap-1.5">
            <Icon name="calendar" className="size-4" />
            {fmtEventTime(e)}
          </p>
          <p className="flex items-center gap-1.5">
            <Icon name={e.is_online ? "globe" : "pin"} className="size-4 shrink-0" />
            <span className="truncate">{placeText(e)}</span>
          </p>
        </div>

        <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-slate-900 shadow">
          View details
          <Icon name="arrow" className="size-4" />
        </span>
      </div>
    </button>
  );
}
