"""Merge the same event listed by more than one source."""

from __future__ import annotations

import re
from datetime import timedelta

from rapidfuzz import fuzz

from .models import Event

START_TOLERANCE = timedelta(minutes=30)
LOOKBACK = timedelta(days=1)  # date-only listings start at midnight
TITLE_THRESHOLD = 85
VENUE_THRESHOLD = 70


def _norm(text: str | None) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^\w\s]", " ", (text or "").lower())).strip()


def _same_url(a: Event, b: Event) -> bool:
    return _norm(a.url.rstrip("/")) == _norm(b.url.rstrip("/"))


def _times_match(a: Event, b: Event) -> bool:
    """Start within 30 minutes, or one only has a date and both are on that day."""
    if abs(a.start_dt - b.start_dt) <= START_TOLERANCE:
        return True
    if a.all_day or b.all_day:
        return a.start_dt.date() == b.start_dt.date()
    return False


def is_duplicate(a: Event, b: Event) -> bool:
    if not _times_match(a, b):
        return False
    if _same_url(a, b):
        return True
    if fuzz.token_set_ratio(_norm(a.title), _norm(b.title)) < TITLE_THRESHOLD:
        return False
    if a.venue and b.venue and not (a.is_online and b.is_online):
        if fuzz.token_set_ratio(_norm(a.venue), _norm(b.venue)) < VENUE_THRESHOLD:
            return False
    return True


def _merge(keep: Event, drop: Event) -> Event:
    sources = set(keep.also_on) | set(drop.also_on) | {drop.source}
    sources.discard(keep.source)
    keep.also_on = sorted(sources)
    # The richer record can still be date-only (AllEvents listings); keep a known time.
    if not keep.time_known and drop.time_known and not drop.all_day:
        keep.start, keep.end = drop.start, drop.end
        keep.all_day, keep.time_known = False, True
    return keep


def dedupe(events: list[Event]) -> list[Event]:
    """Returns a new list with duplicates merged. Keeps the richer record (more
    filled-in fields, real start time; ties: the one seen first) and lists the
    other's source in also_on."""
    ordered = sorted(events, key=lambda e: (e.start_dt, e.source, e.id))
    kept: list[Event] = []
    for ev in ordered:
        match_idx = None
        # kept is sorted by start; only look back a day
        for i in range(len(kept) - 1, -1, -1):
            if ev.start_dt - kept[i].start_dt > LOOKBACK:
                break
            if is_duplicate(kept[i], ev):
                match_idx = i
                break
        if match_idx is None:
            kept.append(ev)
            continue
        current = kept[match_idx]
        if ev.richness() > current.richness():
            kept[match_idx] = _merge(ev, current)
        else:
            _merge(current, ev)
    return kept
