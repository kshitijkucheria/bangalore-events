// Mirrors ingest/ingest/models.py. Keep the two in sync.

export const CATEGORIES = [
  "tech",
  "startup",
  "music",
  "comedy",
  "arts",
  "workshop",
  "food",
  "sports",
  "games",
  "wellness",
  "community",
  "other",
] as const;

export type Category = (typeof CATEGORIES)[number];

export interface EventItem {
  id: string;
  title: string;
  description: string;
  start: string; // ISO 8601, +05:30
  end: string | null;
  all_day: boolean;
  /** false when the source only gave a date for a timed event ("time on event page") */
  time_known?: boolean;
  venue: string | null;
  address: string | null;
  area: string | null;
  lat: number | null;
  lon: number | null;
  is_online: boolean;
  category: Category;
  price: string | null;
  is_free: boolean | null;
  url: string;
  image: string | null;
  source: string;
  also_on: string[];
  fetched_at: string;
}

export interface SourceMeta {
  status: "ok" | "failed" | "disabled";
  count: number;
  last_success: string | null;
  error: string | null;
}

export interface Meta {
  generated_at: string;
  total_events: number;
  sources: Record<string, SourceMeta>;
}
