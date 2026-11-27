import { CATEGORIES, type Category, type EventItem } from "../types";
import { DAY, dayKey, effectiveEnd, istParts, startOfIstDay } from "./dates";

export const RANGES = [
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This weekend" },
  { id: "week", label: "Next 7 days" },
  { id: "all", label: "All" },
] as const;

export type RangeId = (typeof RANGES)[number]["id"];
export type Mode = "all" | "in_person" | "online";

export interface Filters {
  range: RangeId;
  categories: Category[];
  area: string; // "" = any
  mode: Mode;
  freeOnly: boolean;
}

export const DEFAULT_FILTERS: Filters = {
  range: "week",
  categories: [],
  area: "",
  mode: "all",
  freeOnly: false,
};

/** [from, to) in absolute time for a quick date filter, evaluated in IST. */
export function rangeBounds(range: RangeId, now: Date): [Date, Date] {
  const far = new Date(8.64e15);
  switch (range) {
    case "today":
      return [now, startOfIstDay(now, 1)];
    case "tomorrow":
      return [startOfIstDay(now, 1), startOfIstDay(now, 2)];
    case "weekend": {
      const dow = istParts(now).weekday;
      if (dow === 6) return [now, startOfIstDay(now, 2)];
      if (dow === 0) return [now, startOfIstDay(now, 1)];
      const sat = startOfIstDay(now, 6 - dow);
      return [sat, new Date(sat.getTime() + 2 * DAY)];
    }
    case "week":
      return [now, new Date(now.getTime() + 7 * DAY)];
    default:
      return [now, far];
  }
}

export function applyFilters(events: EventItem[], f: Filters, search: string, now: Date): EventItem[] {
  const [from, to] = rangeBounds(f.range, now);
  const q = search.trim().toLowerCase();
  return events.filter((e) => {
    if (new Date(e.start) >= to || effectiveEnd(e) <= from) return false;
    if (f.categories.length && !f.categories.includes(e.category)) return false;
    if (f.area && e.area !== f.area) return false;
    if (f.mode === "online" && !e.is_online) return false;
    if (f.mode === "in_person" && e.is_online) return false;
    if (f.freeOnly && e.is_free !== true) return false;
    if (q) {
      const hay = `${e.title}\n${e.venue ?? ""}\n${e.description}`.toLowerCase();
      if (!q.split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  });
}

export interface DayGroup {
  key: string;
  date: Date;
  events: EventItem[];
}

/** Group by IST day. Events already under way are shown on the first day of the range. */
export function groupByDay(events: EventItem[], f: Filters, now: Date): DayGroup[] {
  const [from] = rangeBounds(f.range, now);
  const groups = new Map<string, DayGroup>();
  const sorted = [...events].sort((a, b) => a.start.localeCompare(b.start) || a.title.localeCompare(b.title));
  for (const e of sorted) {
    const start = new Date(e.start);
    const date = start < from ? from : start;
    const key = dayKey(date);
    let g = groups.get(key);
    if (!g) {
      g = { key, date, events: [] };
      groups.set(key, g);
    }
    g.events.push(e);
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key));
}

/** Validate whatever came out of localStorage. */
export function sanitizeFilters(raw: unknown): Filters {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const range = RANGES.some((x) => x.id === r.range) ? (r.range as RangeId) : DEFAULT_FILTERS.range;
  const categories = Array.isArray(r.categories)
    ? (r.categories.filter((c) => (CATEGORIES as readonly string[]).includes(c as string)) as Category[])
    : [];
  const area = typeof r.area === "string" ? r.area : "";
  const mode: Mode = r.mode === "online" || r.mode === "in_person" ? r.mode : "all";
  const freeOnly = r.freeOnly === true;
  return { range, categories, area, mode, freeOnly };
}
