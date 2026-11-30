import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EventItem } from "../types";
import { fmtCountdown, fmtEventTime } from "../lib/dates";
import { CATEGORY_META } from "../lib/category";
import { downloadIcs, googleCalendarUrl } from "../lib/calendar";
import { Icon, type IconName } from "./Icon";
import { Poster } from "./Poster";
import { Sheet } from "./Sheet";
import { HeartButton, placeText, priceText } from "./EventCard";

interface Props {
  event: EventItem | null;
  now: Date;
  saved: boolean;
  onToggleSave: (id: string) => void;
  onClose: () => void;
}

function directionsUrl(e: EventItem): string | null {
  if (e.lat != null && e.lon != null) return `https://www.google.com/maps/search/?api=1&query=${e.lat},${e.lon}`;
  if (e.address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address)}`;
  return null;
}

export function EventSheet({ event, now, saved, onToggleSave, onClose }: Props) {
  // keep showing the last event while the sheet animates closed
  const last = useRef<EventItem | null>(null);
  if (event) last.current = event;
  const e = event ?? last.current;

  const [toast, setToast] = useState("");
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2000);
    return () => clearTimeout(t);
  }, [toast]);

  if (!e) return null;
  const meta = CATEGORY_META[e.category];
  const price = priceText(e);
  const directions = directionsUrl(e);

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: e.title, text: `${e.title} · ${fmtEventTime(e)}`, url: e.url });
      } else {
        await navigator.clipboard.writeText(e.url);
        setToast("Link copied");
      }
    } catch {
      // user cancelled the share sheet
    }
  };

  return (
    <Sheet
      open={!!event}
      onClose={onClose}
      label="Event details"
      footer={
        <a
          href={e.url}
          target="_blank"
          rel="noopener noreferrer"
          className={`flex w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-r ${meta.gradient} py-3.5 text-base font-bold text-white shadow-lg transition active:scale-[0.98]`}
        >
          Open event page
          <Icon name="external" className="size-4.5" />
        </a>
      }
    >
      <div className="px-5 pb-6">
        <div className="relative">
          <Poster event={e} big className="h-40 rounded-3xl" />
          <span className="absolute bottom-3 left-3 rounded-full bg-black/30 px-3 py-1 text-xs font-bold text-white uppercase backdrop-blur">
            {meta.label}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/30 text-white backdrop-blur transition active:scale-90"
          >
            <Icon name="x" className="size-5" />
          </button>
        </div>

        <div className="mt-4 flex items-start gap-2">
          <h2 className="flex-1 text-2xl leading-tight font-extrabold tracking-tight">{e.title}</h2>
          <HeartButton saved={saved} onClick={() => onToggleSave(e.id)} className="-mt-1 -mr-2 bg-slate-100 dark:bg-white/10" />
        </div>

        <div className="mt-4 space-y-3">
          <InfoRow icon="calendar" title={fmtEventTime(e)} sub={fmtCountdown(e, now)} />
          <InfoRow
            icon={e.is_online ? "globe" : "pin"}
            title={placeText(e)}
            sub={e.address && e.address !== e.venue ? e.address : undefined}
            action={
              directions ? (
                <a
                  href={directions}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex shrink-0 items-center gap-1 rounded-full bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-200"
                >
                  <Icon name="directions" className="size-3.5" />
                  Directions
                </a>
              ) : undefined
            }
          />
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className={`rounded-full px-2.5 py-1 ${meta.chip}`}>{meta.label}</span>
          {price && (
            <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200">
              {price}
            </span>
          )}
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-600 dark:bg-white/10 dark:text-slate-300">
            via {[e.source, ...e.also_on].join(", ")}
          </span>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <ActionButton icon="calendar" label="Google Cal" href={googleCalendarUrl(e)} />
          <ActionButton icon="download" label=".ics file" onClick={() => downloadIcs(e)} />
          <ActionButton icon="share" label="Share" onClick={share} />
        </div>

        {e.description && (
          <div className="mt-6">
            <h3 className="text-sm font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">About</h3>
            <p className="mt-2 text-[15px] leading-relaxed whitespace-pre-line text-slate-700 dark:text-slate-300">
              {e.description}
            </p>
          </div>
        )}
      </div>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[60] flex justify-center">
          <span className="animate-fade-up rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white shadow-lg dark:bg-white dark:text-slate-900">
            {toast}
          </span>
        </div>
      )}
    </Sheet>
  );
}

function InfoRow({ icon, title, sub, action }: { icon: IconName; title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300">
        <Icon name={icon} className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-snug font-semibold">{title}</p>
        {sub && <p className="line-clamp-2 text-[13px] text-slate-500 dark:text-slate-400">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

function ActionButton({ icon, label, href, onClick }: { icon: IconName; label: string; href?: string; onClick?: () => void }) {
  const cls =
    "flex flex-col items-center gap-1.5 rounded-2xl bg-slate-100 py-3 text-xs font-semibold text-slate-700 transition active:scale-95 dark:bg-white/10 dark:text-slate-200";
  const inner = (
    <>
      <Icon name={icon} className="size-5" />
      {label}
    </>
  );
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {inner}
    </a>
  ) : (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}
