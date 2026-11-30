import type { Category } from "../types";
import { DEFAULT_FILTERS, type Filters, type Mode } from "../lib/filters";
import { CATEGORY_META } from "../lib/category";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

interface Props {
  open: boolean;
  onClose: () => void;
  filters: Filters;
  onChange: (f: Filters) => void;
  categories: Category[];
  areas: string[];
  showFree: boolean;
  resultCount: number;
}

const MODES: { id: Mode; label: string }[] = [
  { id: "all", label: "Any" },
  { id: "in_person", label: "In person" },
  { id: "online", label: "Online" },
];

const pill = (active: boolean) =>
  `rounded-full px-3.5 py-2 text-sm font-semibold transition active:scale-95 ${
    active
      ? "bg-slate-900 text-white shadow dark:bg-white dark:text-slate-900"
      : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"
  }`;

export function FilterSheet({ open, onClose, filters: f, onChange, categories, areas, showFree, resultCount }: Props) {
  const set = (patch: Partial<Filters>) => onChange({ ...f, ...patch });
  const toggleCat = (c: Category) =>
    set({ categories: f.categories.includes(c) ? f.categories.filter((x) => x !== c) : [...f.categories, c] });

  return (
    <Sheet
      open={open}
      onClose={onClose}
      label="Filters"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_FILTERS, range: f.range, day: f.day })}
            className="rounded-2xl px-5 py-3.5 font-semibold text-slate-600 dark:text-slate-300"
          >
            Reset
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl bg-linear-to-r from-indigo-500 via-purple-500 to-pink-500 py-3.5 font-bold text-white shadow-lg transition active:scale-[0.98]"
          >
            Show {resultCount} event{resultCount === 1 ? "" : "s"}
          </button>
        </div>
      }
    >
      <div className="space-y-7 px-5 pt-2 pb-6">
        <h2 className="text-2xl font-extrabold tracking-tight">Filters</h2>

        {categories.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">Category</h3>
            <div className="grid grid-cols-3 gap-2">
              {categories.map((c) => {
                const active = f.categories.includes(c);
                const meta = CATEGORY_META[c];
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleCat(c)}
                    className={`relative flex flex-col items-center gap-1.5 overflow-hidden rounded-2xl py-3 text-xs font-bold transition active:scale-95 ${
                      active
                        ? `bg-linear-to-br ${meta.gradient} text-white shadow-md`
                        : "bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200"
                    }`}
                  >
                    <Icon name={c} className="size-6" />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        <section>
          <h3 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">Format</h3>
          <div className="grid grid-cols-3 rounded-2xl bg-slate-100 p-1 dark:bg-white/10">
            {MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={f.mode === m.id}
                onClick={() => set({ mode: m.id })}
                className={`rounded-xl py-2.5 text-sm font-semibold transition ${
                  f.mode === m.id ? "bg-white text-slate-900 shadow dark:bg-slate-700 dark:text-white" : "text-slate-600 dark:text-slate-300"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </section>

        {areas.length > 0 && (
          <section>
            <h3 className="mb-3 text-sm font-bold tracking-wide text-slate-500 uppercase dark:text-slate-400">Area</h3>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={pill(!f.area)} onClick={() => set({ area: "" })}>
                Anywhere
              </button>
              {areas.map((a) => (
                <button key={a} type="button" className={pill(f.area === a)} aria-pressed={f.area === a}
                  onClick={() => set({ area: f.area === a ? "" : a })}>
                  {a}
                </button>
              ))}
            </div>
          </section>
        )}

        {showFree && (
          <section>
            <label className="flex items-center justify-between rounded-2xl bg-slate-100 px-4 py-3.5 font-semibold dark:bg-white/10">
              Free events only
              <input
                type="checkbox"
                checked={f.freeOnly}
                onChange={(e) => set({ freeOnly: e.target.checked })}
                className="size-5 accent-indigo-600"
              />
            </label>
          </section>
        )}
      </div>
    </Sheet>
  );
}
