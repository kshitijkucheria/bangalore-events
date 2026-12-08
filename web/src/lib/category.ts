import type { Category } from "../types";

interface CategoryMeta {
  label: string;
  /** Tailwind gradient stops for posters and the hero card */
  gradient: string;
  /** Accent text colour for small labels */
  text: string;
  /** Soft chip background */
  chip: string;
}

// Full class strings so Tailwind can see them.
export const CATEGORY_META: Record<Category, CategoryMeta> = {
  tech: {
    label: "Tech",
    gradient: "from-sky-500 via-blue-600 to-indigo-700",
    text: "text-blue-600 dark:text-sky-300",
    chip: "bg-sky-100 text-sky-800 dark:bg-sky-400/15 dark:text-sky-200",
  },
  startup: {
    label: "Startup",
    gradient: "from-violet-500 via-purple-600 to-fuchsia-700",
    text: "text-purple-600 dark:text-violet-300",
    chip: "bg-violet-100 text-violet-800 dark:bg-violet-400/15 dark:text-violet-200",
  },
  music: {
    label: "Music",
    gradient: "from-pink-500 via-rose-600 to-red-600",
    text: "text-rose-600 dark:text-pink-300",
    chip: "bg-pink-100 text-pink-800 dark:bg-pink-400/15 dark:text-pink-200",
  },
  comedy: {
    label: "Comedy",
    gradient: "from-yellow-400 via-amber-500 to-orange-600",
    text: "text-amber-600 dark:text-amber-300",
    chip: "bg-amber-100 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  },
  arts: {
    label: "Arts",
    gradient: "from-rose-500 via-fuchsia-600 to-purple-700",
    text: "text-fuchsia-600 dark:text-fuchsia-300",
    chip: "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-400/15 dark:text-fuchsia-200",
  },
  workshop: {
    label: "Workshop",
    gradient: "from-teal-400 via-cyan-600 to-sky-700",
    text: "text-cyan-600 dark:text-cyan-300",
    chip: "bg-cyan-100 text-cyan-800 dark:bg-cyan-400/15 dark:text-cyan-200",
  },
  food: {
    label: "Food",
    gradient: "from-amber-400 via-orange-600 to-red-600",
    text: "text-orange-600 dark:text-orange-300",
    chip: "bg-orange-100 text-orange-800 dark:bg-orange-400/15 dark:text-orange-200",
  },
  sports: {
    label: "Sports",
    gradient: "from-lime-400 via-green-600 to-emerald-700",
    text: "text-green-600 dark:text-lime-300",
    chip: "bg-lime-100 text-lime-800 dark:bg-lime-400/15 dark:text-lime-200",
  },
  games: {
    label: "Games",
    gradient: "from-red-500 via-red-700 to-zinc-900",
    text: "text-red-600 dark:text-red-300",
    chip: "bg-red-100 text-red-800 dark:bg-red-400/15 dark:text-red-200",
  },
  wellness: {
    label: "Wellness",
    gradient: "from-emerald-400 via-teal-600 to-cyan-700",
    text: "text-emerald-600 dark:text-emerald-300",
    chip: "bg-emerald-100 text-emerald-800 dark:bg-emerald-400/15 dark:text-emerald-200",
  },
  community: {
    label: "Community",
    gradient: "from-indigo-500 via-blue-600 to-cyan-600",
    text: "text-indigo-600 dark:text-indigo-300",
    chip: "bg-indigo-100 text-indigo-800 dark:bg-indigo-400/15 dark:text-indigo-200",
  },
  other: {
    label: "Other",
    gradient: "from-slate-500 via-slate-600 to-slate-800",
    text: "text-slate-600 dark:text-slate-300",
    chip: "bg-slate-200 text-slate-700 dark:bg-slate-400/15 dark:text-slate-200",
  },
};
