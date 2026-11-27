import type { Category } from "../types";
import { DEFAULT_FILTERS, RANGES, type Filters, type Mode } from "../lib/filters";

interface Props {
  filters: Filters;
  onChange: (f: Filters) => void;
  search: string;
  onSearch: (s: string) => void;
  categories: Category[];
  areas: string[];
  showFree: boolean;
}

const chip = (active: boolean) =>
  `shrink-0 rounded-full border px-3 py-1.5 text-sm whitespace-nowrap transition ${
    active
      ? "border-indigo-600 bg-indigo-600 text-white dark:border-indigo-500 dark:bg-indigo-500"
      : "border-gray-300 bg-white text-gray-700 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-300"
  }`;

const MODES: { id: Mode; label: string }[] = [
  { id: "all", label: "All" },
  { id: "in_person", label: "In person" },
  { id: "online", label: "Online" },
];

export function FilterBar({ filters: f, onChange, search, onSearch, categories, areas, showFree }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...f, ...patch });
  const toggleCat = (c: Category) =>
    set({ categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] });
  const isDefault = !f.categories.length && !f.area && f.mode === "all" && !f.freeOnly && !search;

  return (
    <div className="space-y-3">
      <input
        type="search"
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        placeholder="Search title, venue, description"
        aria-label="Search events"
        className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-base outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/30 dark:border-gray-700 dark:bg-gray-900"
      />

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Date">
        {RANGES.map((r) => (
          <button key={r.id} type="button" className={chip(f.range === r.id)} aria-pressed={f.range === r.id}
            onClick={() => set({ range: r.id })}>
            {r.label}
          </button>
        ))}
      </div>

      {categories.length > 1 && (
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4" role="group" aria-label="Categories">
          {categories.map((c) => (
            <button key={c} type="button" className={`${chip(f.categories.includes(c))} capitalize`}
              aria-pressed={f.categories.includes(c)} onClick={() => toggleCat(c)}>
              {c}
            </button>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {areas.length > 0 && (
          <select
            value={f.area}
            onChange={(e) => set({ area: e.target.value })}
            aria-label="Area"
            className="rounded-lg border border-gray-300 bg-white px-2 py-1.5 dark:border-gray-700 dark:bg-gray-900"
          >
            <option value="">All areas</option>
            {areas.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        )}

        <div className="flex overflow-hidden rounded-lg border border-gray-300 dark:border-gray-700" role="group" aria-label="Format">
          {MODES.map((m) => (
            <button key={m.id} type="button" aria-pressed={f.mode === m.id} onClick={() => set({ mode: m.id })}
              className={`px-2.5 py-1.5 ${f.mode === m.id ? "bg-indigo-600 text-white dark:bg-indigo-500" : "bg-white dark:bg-gray-900"}`}>
              {m.label}
            </button>
          ))}
        </div>

        {showFree && (
          <label className="flex items-center gap-1.5 rounded-lg border border-gray-300 px-2.5 py-1.5 dark:border-gray-700">
            <input type="checkbox" checked={f.freeOnly} onChange={(e) => set({ freeOnly: e.target.checked })}
              className="accent-indigo-600" />
            Free only
          </label>
        )}

        {!isDefault && (
          <button type="button" className="ml-auto text-indigo-700 underline-offset-2 hover:underline dark:text-indigo-300"
            onClick={() => { onChange({ ...DEFAULT_FILTERS, range: f.range }); onSearch(""); }}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
