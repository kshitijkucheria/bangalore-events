// All display and day math happens in IST (UTC+5:30, no DST), whatever the device timezone.
import type { EventItem } from "../types";

const IST_OFFSET_MS = 330 * 60_000;
const DAY_MS = 86_400_000;
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS_LONG = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

interface IstParts {
  year: number;
  month: number; // 0-11
  day: number;
  weekday: number; // 0 = Sunday
  hour: number;
  minute: number;
}

export function istParts(d: Date): IstParts {
  const s = new Date(d.getTime() + IST_OFFSET_MS);
  return {
    year: s.getUTCFullYear(),
    month: s.getUTCMonth(),
    day: s.getUTCDate(),
    weekday: s.getUTCDay(),
    hour: s.getUTCHours(),
    minute: s.getUTCMinutes(),
  };
}

/** Midnight IST at the start of the day containing `d`, plus `addDays`. */
export function startOfIstDay(d: Date, addDays = 0): Date {
  const p = istParts(d);
  return new Date(Date.UTC(p.year, p.month, p.day + addDays) - IST_OFFSET_MS);
}

export function dayKey(d: Date): string {
  const p = istParts(d);
  return `${p.year}-${String(p.month + 1).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

export function fmtDate(d: Date): string {
  const p = istParts(d);
  return `${WEEKDAYS[p.weekday]} ${p.day} ${MONTHS[p.month]}`;
}

export function fmtTime(d: Date): string {
  const p = istParts(d);
  const h12 = p.hour % 12 || 12;
  return `${h12}:${String(p.minute).padStart(2, "0")} ${p.hour < 12 ? "AM" : "PM"}`;
}

/** "Sat 30 Nov, 7:00 PM – 9:00 PM", "Sat 5 Dec – Sun 6 Dec", "Sat 30 Nov · All day" */
export function fmtEventTime(e: EventItem): string {
  const start = new Date(e.start);
  const end = e.end ? new Date(e.end) : null;
  if (e.all_day) {
    if (end && dayKey(end) !== dayKey(start)) return `${fmtDate(start)} – ${fmtDate(end)}`;
    return `${fmtDate(start)} · All day`;
  }
  const head = `${fmtDate(start)}, ${fmtTime(start)}`;
  if (!end) return head;
  if (dayKey(end) === dayKey(start)) return `${head} – ${fmtTime(end)}`;
  return `${head} – ${fmtDate(end)}, ${fmtTime(end)}`;
}

export function fmtDayHeader(d: Date, now: Date): string {
  const key = dayKey(d);
  const p = istParts(d);
  const long = `${WEEKDAYS_LONG[p.weekday]}, ${p.day} ${MONTHS[p.month]}`;
  if (key === dayKey(now)) return `Today · ${long}`;
  if (key === dayKey(startOfIstDay(now, 1))) return `Tomorrow · ${long}`;
  return long;
}

/** When the event is over. Same rule as the ingester: no end -> 3 hours (all-day -> 1 day). */
export function effectiveEnd(e: EventItem): Date {
  if (e.end) return new Date(e.end);
  const start = new Date(e.start).getTime();
  return new Date(start + (e.all_day ? DAY_MS : 3 * 3_600_000));
}

export function timeAgo(iso: string, now: Date): string {
  const mins = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 60_000));
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const hours = Math.round(mins / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} days ago`;
}

export const DAY = DAY_MS;
