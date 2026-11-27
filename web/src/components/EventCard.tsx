import { useEffect, useRef, useState } from "react";
import type { Category, EventItem } from "../types";
import { fmtEventTime } from "../lib/dates";
import { downloadIcs, googleCalendarUrl } from "../lib/calendar";

export const CATEGORY_STYLE: Record<Category, string> = {
  tech: "bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-200",
  startup: "bg-violet-100 text-violet-800 dark:bg-violet-900/50 dark:text-violet-200",
  music: "bg-pink-100 text-pink-800 dark:bg-pink-900/50 dark:text-pink-200",
  comedy: "bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-200",
  arts: "bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-200",
  workshop: "bg-teal-100 text-teal-800 dark:bg-teal-900/50 dark:text-teal-200",
  food: "bg-orange-100 text-orange-800 dark:bg-orange-900/50 dark:text-orange-200",
  sports: "bg-lime-100 text-lime-800 dark:bg-lime-900/50 dark:text-lime-200",
  wellness: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-200",
  community: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900/50 dark:text-indigo-200",
  other: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300",
};

function placeLine(e: EventItem): string {
  if (e.is_online && (!e.venue || e.venue === "Online")) return "Online";
  if (!e.venue && !e.area) return "Venue on event page";
  const parts = [e.venue, e.area && !e.venue?.includes(e.area) ? e.area : null].filter(Boolean);
  return parts.join(" · ");
}

export function EventCard({ event: e }: { event: EventItem }) {
  const [imgOk, setImgOk] = useState(true);
  const place = placeLine(e);
  const price = e.price ?? (e.is_free ? "Free" : null);

  return (
    <article className="relative flex gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm transition active:scale-[0.99] dark:border-gray-800 dark:bg-gray-900">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium text-indigo-700 dark:text-indigo-300">{fmtEventTime(e)}</p>
        <h3 className="mt-0.5 text-[15px] leading-snug font-semibold">
          <a
            href={e.url}
            target="_blank"
            rel="noopener noreferrer"
            className="after:absolute after:inset-0 after:rounded-xl focus:outline-none focus-visible:underline"
          >
            {e.title}
          </a>
        </h3>
        {place && <p className="mt-0.5 truncate text-sm text-gray-600 dark:text-gray-400">{place}</p>}
        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className={`rounded-full px-2 py-0.5 font-medium capitalize ${CATEGORY_STYLE[e.category]}`}>
            {e.category}
          </span>
          {price && (
            <span className="rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-800 dark:bg-green-900/50 dark:text-green-200">
              {price}
            </span>
          )}
          <span
            className="rounded border border-gray-200 px-1.5 py-px text-gray-500 dark:border-gray-700 dark:text-gray-400"
            title={e.also_on.length ? `Also on: ${e.also_on.join(", ")}` : undefined}
          >
            {e.source}
            {e.also_on.length ? ` +${e.also_on.length}` : ""}
          </span>
          <span className="ml-auto">
            <AddToCalendar event={e} />
          </span>
        </div>
      </div>
      {e.image && imgOk && (
        <img
          src={e.image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="h-20 w-20 shrink-0 rounded-lg object-cover"
        />
      )}
    </article>
  );
}

function AddToCalendar({ event }: { event: EventItem }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (ev: Event) => {
      if (!ref.current?.contains(ev.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  return (
    <div ref={ref} className="relative z-10">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="rounded-full px-2 py-1 text-[11px] font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-950"
      >
        + Calendar
      </button>
      {open && (
        <div className="absolute right-0 bottom-full mb-1 w-44 overflow-hidden rounded-lg border border-gray-200 bg-white text-sm shadow-lg dark:border-gray-700 dark:bg-gray-800">
          <a
            href={googleCalendarUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => setOpen(false)}
            className="block px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            Google Calendar
          </a>
          <button
            type="button"
            onClick={() => {
              downloadIcs(event);
              setOpen(false);
            }}
            className="block w-full px-3 py-2 text-left hover:bg-gray-100 dark:hover:bg-gray-700"
          >
            Download .ics
          </button>
        </div>
      )}
    </div>
  );
}
