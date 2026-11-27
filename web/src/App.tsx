import { useEffect, useMemo, useState } from "react";
import { CATEGORIES, type EventItem, type Meta } from "./types";
import { applyFilters, groupByDay, type Filters } from "./lib/filters";
import { loadFilters, saveFilters } from "./lib/storage";
import { fmtDayHeader } from "./lib/dates";
import { FilterBar } from "./components/FilterBar";
import { EventCard } from "./components/EventCard";
import { Footer } from "./components/Footer";
import { useInstallPrompt } from "./lib/install";

const BASE = import.meta.env.BASE_URL;

async function getJson<T>(name: string): Promise<T> {
  const res = await fetch(`${BASE}${name}`, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json() as Promise<T>;
}

type Load = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; events: EventItem[]; meta: Meta | null };

export default function App() {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [filters, setFilters] = useState<Filters>(loadFilters);
  const [search, setSearch] = useState("");
  const [now, setNow] = useState(() => new Date());
  const [offline, setOffline] = useState(() => typeof navigator !== "undefined" && !navigator.onLine);
  const install = useInstallPrompt();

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

  const events = load.state === "ready" ? load.events : [];

  const { categories, areas, showFree } = useMemo(() => {
    const cats = new Set(events.map((e) => e.category));
    return {
      categories: CATEGORIES.filter((c) => cats.has(c)),
      areas: [...new Set(events.map((e) => e.area).filter((a): a is string => !!a))].sort(),
      showFree: events.some((e) => e.is_free !== null),
    };
  }, [events]);

  // Ignore a saved area/free filter that no longer applies to the data.
  const effective: Filters = useMemo(
    () => ({
      ...filters,
      area: areas.includes(filters.area) ? filters.area : "",
      freeOnly: showFree && filters.freeOnly,
    }),
    [filters, areas, showFree],
  );

  const groups = useMemo(() => {
    const visible = applyFilters(events, effective, search, now);
    return groupByDay(visible, effective, now);
  }, [events, effective, search, now]);
  const count = groups.reduce((n, g) => n + g.events.length, 0);

  return (
    <div className="mx-auto min-h-dvh max-w-2xl px-4 pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="mb-3 flex items-center gap-3">
        <h1 className="text-xl font-bold tracking-tight">Bangalore Events</h1>
        {load.state === "ready" && (
          <span className="text-sm text-gray-500 dark:text-gray-400">
            {count} event{count === 1 ? "" : "s"}
          </span>
        )}
        {install && (
          <button
            type="button"
            onClick={install}
            className="ml-auto rounded-full bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm active:bg-indigo-700 dark:bg-indigo-500"
          >
            Install app
          </button>
        )}
      </header>

      <FilterBar
        filters={effective}
        onChange={setFilters}
        search={search}
        onSearch={setSearch}
        categories={categories}
        areas={areas}
        showFree={showFree}
      />

      <main className="mt-4">
        {load.state === "loading" && <p className="py-12 text-center text-gray-500">Loading events…</p>}
        {load.state === "error" && (
          <p className="py-12 text-center text-gray-500">
            Couldn't load events ({load.message}). Check your connection and reload.
          </p>
        )}
        {load.state === "ready" && count === 0 && (
          <p className="py-12 text-center text-gray-500">No events match these filters.</p>
        )}
        {groups.map((g) => (
          <section key={g.key} className="mb-4">
            <h2 className="sticky top-0 z-20 -mx-4 bg-gray-50/95 px-4 py-2 text-sm font-semibold text-gray-700 backdrop-blur dark:bg-gray-950/95 dark:text-gray-300">
              {fmtDayHeader(g.date, now)}
              <span className="ml-2 font-normal text-gray-400">{g.events.length}</span>
            </h2>
            <div className="space-y-2">
              {g.events.map((e) => (
                <EventCard key={e.id} event={e} />
              ))}
            </div>
          </section>
        ))}
      </main>

      <Footer meta={load.state === "ready" ? load.meta : null} now={now} offline={offline} />
    </div>
  );
}
