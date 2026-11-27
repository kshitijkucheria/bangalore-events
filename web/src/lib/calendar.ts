// "Add to calendar": .ics generated in the browser, plus a Google Calendar link.
import type { EventItem } from "../types";
import { DAY, effectiveEnd, istParts } from "./dates";

function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function istDate(d: Date): string {
  const p = istParts(d);
  return `${p.year}${String(p.month + 1).padStart(2, "0")}${String(p.day).padStart(2, "0")}`;
}

/** [DTSTART value, DTEND value, isDate] */
function times(e: EventItem): [string, string, boolean] {
  const start = new Date(e.start);
  const end = effectiveEnd(e);
  if (e.all_day) {
    // iCal all-day end is exclusive: the day after the last day
    return [istDate(start), istDate(new Date(end.getTime() + DAY - 1000)), true];
  }
  return [utcStamp(start), utcStamp(end), false];
}

function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Fold lines to 75 octets as RFC 5545 requires. */
function fold(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let cur = "";
  let bytes = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (bytes + n > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = "";
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  parts.push(cur);
  return parts.join("\r\n ");
}

function place(e: EventItem): string {
  return e.address || e.venue || (e.is_online ? "Online" : "");
}

export function buildIcs(e: EventItem, now = new Date()): string {
  const [start, end, isDate] = times(e);
  const dt = (name: string, v: string) => (isDate ? `${name};VALUE=DATE:${v}` : `${name}:${v}`);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//blr-events//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${e.id}@blr-events`,
    `DTSTAMP:${utcStamp(now)}`,
    dt("DTSTART", start),
    dt("DTEND", end),
    `SUMMARY:${escapeText(e.title)}`,
    `DESCRIPTION:${escapeText(`${e.description ? e.description + "\n\n" : ""}${e.url}`)}`,
    `LOCATION:${escapeText(place(e))}`,
    `URL:${e.url}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadIcs(e: EventItem): void {
  const blob = new Blob([buildIcs(e)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${e.title.replace(/[^\w]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "event"}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function googleCalendarUrl(e: EventItem): string {
  const [start, end] = times(e);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${start}/${end}`,
    details: `${e.description ? e.description + "\n\n" : ""}${e.url}`,
    location: place(e),
    ctz: "Asia/Kolkata",
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}
