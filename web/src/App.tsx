import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORIES, type EventItem, type Meta } from "./types";
import {
  DEFAULT_FILTERS,
  activeFilterCount,
  applyFilters,
  dateBounds,
  groupByDay,
  matchesFilters,
  type Filters,
} from "./lib/filters";
import { loadFilters, saveFilters } from "./lib/storage";
import { dayKey, effectiveEnd, istParts, monthShort, timeAgo, weekdayLong, startOfIstDay } from "./lib/dates";
import { CATEGORY_META } from "./lib/category";
import { useInstallPrompt } from "./lib/install";
import { useSaved } from "./lib/saved";
import { Icon } from "./components/Icon";
import { DateStrip } from "./components/DateStrip";
import { EventCard } from "./components/EventCard";
import { NextUp } from "./components/NextUp";
import { EventSheet } from "./components/EventSheet";
import { FilterSheet } from "./components/FilterSheet";
import { SkeletonList } from "./components/Skeleton";
import { Footer } from "./components/Footer";

const BASE = import.meta.env.BASE_URL;

async function getJson<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}${name}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

type Load =
  | { state: "loading" }
  | { state: "error"; message: string }
  | { state: "ready"; events: EventItem[]; meta: Meta | null };

type View = "explore" | "saved";

export default function App() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [filters, setFilters] = useState<Filters>(loadFilters);
  const [search, setSearch] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [offline, setOffline] = useState(() => !navigator.onLine);
  const [view, setView] = useState<View>("explore");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [saved, toggleSaved] = useSaved();
  const install = useInstallPrompt();

  // --- data + clocks -------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    Promise.all([getJson<EventItem[]>("events.json"), getJson<Meta>("meta.json").catch(() => null)])
      .then(([events, meta]) => !cancelled && setLoad({ state: "ready", events, meta }))
      .catch((err: Error) => !cancelled && setLoad({ state: "error", message: err.message }));
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const tick = setInterval(() => setNow(new Date()), 60_000);
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      clearInterval(tick);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  useEffect(() => saveFilters(filters), [filters]);

  // Shadow under the sticky bar once the page has scrolled.
  const sentinel = useRef<HTMLDivElement>(null);
  const [stuck, setStuck] = useState(false);
  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setStuck(!entry.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // --- derived -------------------------------------------------------------
  const events = useMemo(
    () => (load.state === "ready" ? load.events.filter((e) => effectiveEnd(e) > now) : []),
    [load, now],
  );

  const { categories, areas, showFree } = useMemo(() => {
    const cats = new Set(events.map((e) => e.category));
    return {
      categories: CATEGORIES.filter((c) => cats.has(c)),
      areas: [...new Set(events.map((e) => e.area).filter((a): a is string => !!a))].sort(),
      showFree: events.some((e) => e.is_free !== null),
    };
  }, [events]);

  // Ignore saved filters that no longer apply to the data (old day, vanished area).
  const effective: Filters = useMemo(
    () => ({
      ...filters,
      day: filters.day && filters.day >= dayKey(now) ? filters.day : "",
      area: areas.includes(filters.area) ? filters.area : "",
      freeOnly: showFree && filters.freeOnly,
    }),
    [filters, areas, showFree, now],
  );

  const nonDateMatches = useMemo(
    () => events.filter((e) => matchesFilters(e, effective, search)),
    [events, effective, search],
  );

  const visible = useMemo(() => applyFilters(events, effective, search, now), [events, effective, search, now]);

  const savedEvents = useMemo(() => events.filter((e) => saved.has(e.id)), [events, saved]);

  const showHero =
    view === "explore" && !search && !effective.day && ["all", "today", "week"].includes(effective.range);

  const { hero, groups } = useMemo(() => {
    if (view === "saved") return { hero: null, groups: groupByDay(savedEvents, now) };
    const [from] = dateBounds(effective, now);
    const sorted = [...visible].sort((a, b) => a.start.localeCompare(b.start));
    // Skip multi-day runs (exhibitions, month-long attractions): they would sit here every day.
    const hero = showHero
      ? (sorted.find((e) => effectiveEnd(e).getTime() - new Date(e.start).getTime() <= 24 * 3_600_000) ?? null)
      : null;
    return { hero, groups: groupByDay(hero ? visible.filter((e) => e !== hero) : visible, from) };
  }, [view, savedEvents, visible, effective, now, showHero]);

  const listCount = view === "saved" ? savedEvents.length : visible.length;
  const selected = selectedId ? (events.find((e) => e.id === selectedId) ?? null) : null;
  const badge = activeFilterCount(effective);
  const ready = load.state === "ready";

  const clearAll = () => {
    setFilters({ ...DEFAULT_FILTERS });
    setSearch("");
  };

  return (
    <div className="relative min-h-dvh overflow-x-clip">
      <div className="hero-glow pointer-events-none absolute inset-x-0 top-0 -z-0 h-96" />

      {/* ---- Hero ---- */}
      <header className="relative mx-auto flex max-w-2xl items-start gap-3 px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-4">
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold tracking-[0.22em] text-indigo-600 uppercase dark:text-indigo-300">
            What's on in
          </p>
          <h1 className="bg-linear-to-r from-indigo-600 via-purple-600 to-pink-500 bg-clip-text pb-1 text-[44px] leading-none font-black tracking-tight text-transparent dark:from-indigo-300 dark:via-purple-300 dark:to-pink-300">
            Bangalore
          </h1>
          <p className="mt-1 text-sm font-medium text-slate-600 dark:text-slate-400">
            {ready ? (
              <>
                {events.length} upcoming events
                {load.meta && <> · updated {timeAgo(load.meta.generated_at, now)}</>}
              </>
            ) : (
              "Finding events…"
            )}
          </p>
        </div>
        {install && (
          <button
            type="button"
            onClick={install}
            className="mt-1 flex shrink-0 items-center gap-1.5 rounded-full bg-slate-900 px-4 py-2 text-sm font-bold text-white shadow-lg transition active:scale-95 dark:bg-white dark:text-slate-900"
          >
            <Icon name="install" className="size-4" />
            Install app
          </button>
        )}
      </header>

      {/* ---- Sticky search bar ---- */}
      <div ref={sentinel} className="h-px" />
      <div
        className={`sticky top-0 z-30 h-16 transition-colors duration-200 ${
          stuck ? "bg-slate-50/80 shadow-[0_1px_0_rgb(15_23_42/0.06)] backdrop-blur-xl dark:bg-slate-950/80 dark:shadow-[0_1px_0_rgb(255_255_255/0.06)]" : ""
        }`}
      >
        <div className="mx-auto flex h-full max-w-2xl items-center gap-2 px-4">
          <label className="relative flex-1">
            <span className="sr-only">Search events</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                if (view === "saved") setView("explore");
              }}
              placeholder="Search events, venues…"
              className="h-11 w-full rounded-2xl bg-white pr-10 pl-11 text-base shadow-sm ring-1 ring-slate-900/10 outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-indigo-500 dark:bg-white/10 dark:ring-white/10 [&::-webkit-search-cancel-button]:hidden"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-slate-200 text-slate-600 dark:bg-white/20 dark:text-slate-200"
              >
                <Icon name="x" className="size-4" />
              </button>
            )}
          </label>

          <IconButton label="Filters" onClick={() => setFiltersOpen(true)} active={badge > 0} badge={badge}>
            <Icon name="sliders" className="size-5" />
          </IconButton>
          <IconButton
            label={view === "saved" ? "Show all events" : "Show saved events"}
            onClick={() => setView(view === "saved" ? "explore" : "saved")}
            active={view === "saved"}
            activeClass="bg-rose-500 text-white ring-rose-500 dark:bg-rose-500"
            badge={view === "saved" ? 0 : saved.size && savedEvents.length}
          >
            <Icon name="heart" filled={view === "saved"} className="size-5" />
          </IconButton>
        </div>
      </div>

      <main className="relative mx-auto max-w-2xl px-4">
        {view === "explore" ? (
          <div className="pt-2">
            <DateStrip filters={effective} onChange={setFilters} events={nonDateMatches} now={now} />
            {badge > 0 && <ActivePills filters={effective} onChange={setFilters} />}
          </div>
        ) : (
          <div className="flex items-center gap-3 pt-3">
            <button
              type="button"
              onClick={() => setView("explore")}
              className="grid size-10 place-items-center rounded-full bg-white shadow-sm ring-1 ring-slate-900/10 dark:bg-white/10 dark:ring-white/10"
              aria-label="Back to all events"
            >
              <Icon name="arrow" className="size-5 rotate-180" />
            </button>
            <h2 className="text-2xl font-extrabold tracking-tight">Saved events</h2>
          </div>
        )}

        <div className="mt-5">
          {load.state === "loading" && <SkeletonList />}
          {load.state === "error" && (
            <EmptyState icon="globe" title="Couldn't load events" text={`${load.message}. Check your connection and try again.`}>
              <button type="button" onClick={() => location.reload()} className={primaryBtn}>
                Reload
              </button>
            </EmptyState>
          )}

          {ready && hero && <NextUp event={hero} now={now} onOpen={(e) => setSelectedId(e.id)} />}

          {groups.map((g) => (
            <section key={g.key} className="mb-5">
              <DayHeader date={g.date} now={now} count={g.events.length} />
              <div className="mt-2 space-y-3">
                {g.events.map((e, i) => (
                  <EventCard
                    key={e.id}
                    event={e}
                    groupKey={g.key}
                    index={i}
                    saved={saved.has(e.id)}
                    onToggleSave={toggleSaved}
                    onOpen={(ev) => setSelectedId(ev.id)}
                  />
                ))}
              </div>
            </section>
          ))}

          {ready && listCount === 0 && view === "explore" && (
            <EmptyState icon="sparkles" title="Nothing matches" text="Try another day, or clear your search and filters.">
              <button type="button" onClick={clearAll} className={primaryBtn}>
                Clear filters
              </button>
            </EmptyState>
          )}
          {ready && listCount === 0 && view === "saved" && (
            <EmptyState icon="heart" title="No saved events yet" text="Tap the heart on any event to keep it here.">
              <button type="button" onClick={() => setView("explore")} className={primaryBtn}>
                Browse events
              </button>
            </EmptyState>
          )}
        </div>

        <Footer meta={ready ? load.meta : null} now={now} offline={offline} />
      </main>

      <EventSheet
        event={selected}
        now={now}
        saved={selected ? saved.has(selected.id) : false}
        onToggleSave={toggleSaved}
        onClose={() => setSelectedId(null)}
      />
      <FilterSheet
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        filters={effective}
        onChange={setFilters}
        categories={categories}
        areas={areas}
        showFree={showFree}
        resultCount={visible.length}
      />
    </div>
  );
}

const primaryBtn =
  "mt-5 rounded-full bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500 px-6 py-3 text-sm font-bold text-white shadow-lg transition active:scale-95";

function IconButton({
  label,
  onClick,
  active,
  activeClass = "bg-slate-900 text-white ring-slate-900 dark:bg-white dark:text-slate-900 dark:ring-white",
  badge = 0,
  children,
}: {
  label: string;
  onClick: () => void;
  active: boolean;
  activeClass?: string;
  badge?: number;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`relative grid size-11 shrink-0 place-items-center rounded-2xl shadow-sm ring-1 transition active:scale-90 ${
        active ? activeClass : "bg-white text-slate-700 ring-slate-900/10 dark:bg-white/10 dark:text-slate-200 dark:ring-white/10"
      }`}
    >
      {children}
      {badge > 0 && (
        <span className="absolute -top-1.5 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-pink-500 px-1 text-[11px] font-bold text-white ring-2 ring-slate-50 dark:ring-slate-950">
          {badge}
        </span>
      )}
    </button>
  );
}

function DayHeader({ date, now, count }: { date: Date; now: Date; count: number }) {
  const key = dayKey(date);
  const rel = key === dayKey(now) ? "Today" : key === dayKey(startOfIstDay(now, 1)) ? "Tomorrow" : null;
  return (
    <h2 className="sticky top-16 z-20 -mx-4 flex items-center gap-3 bg-slate-50/85 px-4 py-2.5 backdrop-blur-xl dark:bg-slate-950/85">
      <span className="bg-linear-to-br from-indigo-500 to-pink-500 bg-clip-text text-[34px] leading-none font-black tracking-tight text-transparent">
        {istParts(date).day}
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-extrabold">{weekdayLong(date)}</span>
        <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">{monthShort(date)}</span>
      </span>
      {rel && (
        <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[11px] font-bold tracking-wide text-white uppercase dark:bg-indigo-500">
          {rel}
        </span>
      )}
      <span className="ml-auto text-xs font-semibold text-slate-500 dark:text-slate-400">
        {count} event{count === 1 ? "" : "s"}
      </span>
    </h2>
  );
}

function ActivePills({ filters: f, onChange }: { filters: Filters; onChange: (f: Filters) => void }) {
  const pills: { key: string; label: string; remove: () => void }[] = [
    ...f.categories.map((c) => ({
      key: c,
      label: CATEGORY_META[c].label,
      remove: () => onChange({ ...f, categories: f.categories.filter((x) => x !== c) }),
    })),
    ...(f.area ? [{ key: "area", label: f.area, remove: () => onChange({ ...f, area: "" }) }] : []),
    ...(f.mode !== "all"
      ? [{ key: "mode", label: f.mode === "online" ? "Online" : "In person", remove: () => onChange({ ...f, mode: "all" as const }) }]
      : []),
    ...(f.freeOnly ? [{ key: "free", label: "Free", remove: () => onChange({ ...f, freeOnly: false }) }] : []),
  ];
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {pills.map((p) => (
        <button
          key={p.key}
          type="button"
          onClick={p.remove}
          className="flex animate-fade-in items-center gap-1 rounded-full bg-indigo-100 py-1 pr-2 pl-3 text-xs font-bold text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-200"
        >
          {p.label}
          <Icon name="x" className="size-3.5" />
        </button>
      ))}
    </div>
  );
}

function EmptyState({
  icon,
  title,
  text,
  children,
}: {
  icon: "sparkles" | "heart" | "globe";
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex animate-fade-up flex-col items-center py-14 text-center">
      <span className="grid size-16 place-items-center rounded-3xl bg-linear-to-br from-indigo-500 via-purple-500 to-pink-500 text-white shadow-lg shadow-purple-500/30">
        <Icon name={icon} className="size-8" />
      </span>
      <h3 className="mt-4 text-lg font-extrabold">{title}</h3>
      <p className="mt-1 max-w-xs text-sm text-slate-500 dark:text-slate-400">{text}</p>
      {children}
    </div>
  );
}
