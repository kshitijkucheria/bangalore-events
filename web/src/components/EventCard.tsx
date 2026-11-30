import type { EventItem } from "../types";
import { fmtTimeRange } from "../lib/dates";
import { CATEGORY_META } from "../lib/category";
import { Icon } from "./Icon";
import { Poster } from "./Poster";

export function placeText(e: EventItem): string {
  if (e.is_online && (!e.venue || e.venue === "Online")) return "Online";
  if (!e.venue && !e.area) return "Venue on event page";
  return [e.venue, e.area && !e.venue?.includes(e.area) ? e.area : null].filter(Boolean).join(" · ");
}

export function priceText(e: EventItem): string | null {
  return e.price ?? (e.is_free ? "Free" : null);
}

interface Props {
  event: EventItem;
  groupKey: string;
  index: number;
  saved: boolean;
  onToggleSave: (id: string) => void;
  onOpen: (e: EventItem) => void;
}

export function EventCard({ event: e, groupKey, index, saved, onToggleSave, onOpen }: Props) {
  const meta = CATEGORY_META[e.category];
  const price = priceText(e);

  return (
    <article
      role="button"
      tabIndex={0}
      onClick={() => onOpen(e)}
      onKeyDown={(ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          onOpen(e);
        }
      }}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className="group relative flex animate-fade-up cursor-pointer gap-3.5 rounded-3xl bg-white p-2.5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(15_23_42/0.18)] ring-1 ring-slate-900/5 transition duration-200 outline-none hover:-translate-y-0.5 hover:shadow-[0_2px_4px_rgb(0_0_0/0.05),0_16px_32px_-12px_rgb(15_23_42/0.25)] focus-visible:ring-2 focus-visible:ring-indigo-500 active:scale-[0.98] dark:bg-white/[0.06] dark:shadow-none dark:ring-white/10 dark:hover:bg-white/[0.09]"
    >
      <Poster event={e} className="size-24 shrink-0 rounded-2xl" />

      <div className="min-w-0 flex-1 py-1 pr-9">
        <p className={`flex items-center gap-1 text-xs font-semibold ${meta.text}`}>
          <Icon name="clock" className="size-3.5" />
          {fmtTimeRange(e, groupKey)}
        </p>
        <h3 className="mt-1 line-clamp-2 text-[15px] leading-snug font-bold tracking-tight">{e.title}</h3>
        <p className="mt-1 flex items-center gap-1 truncate text-[13px] text-slate-500 dark:text-slate-400">
          <Icon name={e.is_online ? "globe" : "pin"} className="size-3.5 shrink-0" />
          <span className="truncate">{placeText(e)}</span>
        </p>
        {(price || e.also_on.length > 0) && (
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-semibold">
            {price && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200">
                {price}
              </span>
            )}
            {e.also_on.length > 0 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600 dark:bg-white/10 dark:text-slate-300">
                +{e.also_on.length} source{e.also_on.length > 1 ? "s" : ""}
              </span>
            )}
          </div>
        )}
      </div>

      <HeartButton saved={saved} onClick={() => onToggleSave(e.id)} className="absolute top-2 right-2" />
    </article>
  );
}

export function HeartButton({ saved, onClick, className = "" }: { saved: boolean; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      aria-label={saved ? "Remove from saved" : "Save event"}
      aria-pressed={saved}
      onClick={(ev) => {
        ev.stopPropagation();
        onClick();
      }}
      className={`grid size-9 place-items-center rounded-full transition active:scale-90 ${
        saved ? "text-rose-500" : "text-slate-400 hover:text-rose-400 dark:text-slate-500"
      } ${className}`}
    >
      <Icon name="heart" filled={saved} className={`size-5 ${saved ? "animate-pop" : ""}`} />
    </button>
  );
}
