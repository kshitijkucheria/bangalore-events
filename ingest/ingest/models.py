"""Event model shared by every source. Field names match web/src/types.ts."""

from __future__ import annotations

import hashlib
from dataclasses import dataclass, field
from datetime import datetime, timedelta
from typing import Any

CATEGORIES = (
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
)

# Order of keys in events.json. Keep in sync with web/src/types.ts.
FIELD_ORDER = (
    "id",
    "title",
    "description",
    "start",
    "end",
    "all_day",
    "time_known",
    "venue",
    "address",
    "area",
    "lat",
    "lon",
    "is_online",
    "category",
    "price",
    "is_free",
    "url",
    "image",
    "source",
    "also_on",
    "fetched_at",
)

# Fields that count as "filled in" when dedupe picks which record to keep.
_INFO_FIELDS = (
    "description",
    "end",
    "venue",
    "address",
    "area",
    "lat",
    "lon",
    "price",
    "is_free",
    "image",
)


def make_id(source: str, key: str) -> str:
    """Stable id from source name + the source's own event id (or url)."""
    return hashlib.sha1(f"{source}|{key}".encode("utf-8")).hexdigest()[:16]


@dataclass
class Event:
    id: str
    title: str
    start: str  # ISO 8601, +05:30
    url: str
    source: str
    description: str = ""
    end: str | None = None
    all_day: bool = False
    # False when the source gave only a date for something that has a time
    # (e.g. a concert on a listing page). Shown as "time on event page".
    time_known: bool = True
    venue: str | None = None
    address: str | None = None
    area: str | None = None
    lat: float | None = None
    lon: float | None = None
    is_online: bool = False
    category: str = "other"
    price: str | None = None
    is_free: bool | None = None
    image: str | None = None
    also_on: list[str] = field(default_factory=list)
    fetched_at: str = ""

    # --- convenience -----------------------------------------------------

    @property
    def start_dt(self) -> datetime:
        return datetime.fromisoformat(self.start)

    @property
    def end_dt(self) -> datetime | None:
        return datetime.fromisoformat(self.end) if self.end else None

    def effective_end(self) -> datetime:
        """When the event is over. Without an end time, assume 3 hours."""
        if self.end:
            return datetime.fromisoformat(self.end)
        if self.all_day:
            return self.start_dt + timedelta(days=1)
        return self.start_dt + timedelta(hours=3)

    def richness(self) -> int:
        """Dedupe keeps the richer record: filled-in fields, plus a bonus for a real start time."""
        return self.filled_count() + (2 if self.time_known and not self.all_day else 0)

    def filled_count(self) -> int:
        n = 0
        for name in _INFO_FIELDS:
            value = getattr(self, name)
            if value not in (None, "", []):
                n += 1
        return n

    # --- (de)serialization ----------------------------------------------

    def to_dict(self) -> dict[str, Any]:
        return {name: getattr(self, name) for name in FIELD_ORDER}

    @classmethod
    def from_dict(cls, data: dict[str, Any]) -> "Event":
        known = {k: v for k, v in data.items() if k in FIELD_ORDER}
        known["also_on"] = list(known.get("also_on") or [])
        return cls(**known)

    def content_key(self) -> dict[str, Any]:
        """Everything except fetched_at, for change detection."""
        d = self.to_dict()
        d.pop("fetched_at")
        return d
