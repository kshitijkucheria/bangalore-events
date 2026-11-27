import { DEFAULT_FILTERS, sanitizeFilters, type Filters } from "./filters";

const KEY = "blr-events:filters:v1";

export function loadFilters(): Filters {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitizeFilters(JSON.parse(raw)) : DEFAULT_FILTERS;
  } catch {
    return DEFAULT_FILTERS;
  }
}

export function saveFilters(f: Filters): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(f));
  } catch {
    // private mode / storage full: filters just won't persist
  }
}
