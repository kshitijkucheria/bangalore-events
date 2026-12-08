"""Generic schema.org/Event extractor for event listing pages (District, AllEvents, ...).

Reads only the structured data a page publishes in <script type="application/ld+json">.
No HTML scraping: if a page has no Event JSON-LD, the source reports that and stops.
"""

from __future__ import annotations

import html
import logging
import re
from datetime import date, datetime, time
from typing import Any, Iterable

from dateutil import parser as dtparser
from extruct.jsonld import JsonLdExtractor

from ..models import CATEGORIES, Event, make_id
from ..normalize import IST, clean_text, iso, to_ist
from .base import Source

log = logging.getLogger(__name__)

DEFAULT_MAX_PAGES = 3

# schema.org Event subtypes -> our categories
TYPE_CATEGORY = {
    "MusicEvent": "music",
    "ComedyEvent": "comedy",
    "TheaterEvent": "arts",
    "DanceEvent": "arts",
    "ExhibitionEvent": "arts",
    "ScreeningEvent": "arts",
    "LiteraryEvent": "arts",
    "VisualArtsEvent": "arts",
    "SportsEvent": "sports",
    "FoodEvent": "food",
    "SocialEvent": "community",
}


class NoStructuredData(Exception):
    pass


class JsonLdSource(Source):
    """Config:
    start_urls: list of URLs, or {url, category, keyword} where category is a hint for every
                event on that page and keyword (a word or list of words) keeps only events whose
                title or description mentions it
    max_pages:  how many of start_urls to fetch (default 3)
    """

    def fetch(self) -> list[Event]:
        pages = [p if isinstance(p, dict) else {"url": p} for p in self.config.get("start_urls", [])]
        pages = pages[: int(self.config.get("max_pages", DEFAULT_MAX_PAGES))]
        if not pages:
            raise ValueError("no start_urls configured")

        events: dict[str, Event] = {}
        found_any = False
        errors: list[str] = []
        for page in pages:
            url = page["url"]
            try:
                resp = self.fetcher.get(url)
            except Exception as exc:  # keep going with the other pages
                log.warning("%s: %s failed: %s", self.name, url, exc)
                errors.append(f"{url}: {exc}")
                continue
            objs = list(event_objects(extract_jsonld(resp.text, url)))
            if not objs:
                log.warning("%s: no schema.org Event JSON-LD on %s", self.name, url)
                continue
            found_any = True
            keep = _keyword_filter(page.get("keyword"))
            for obj in objs:
                ev = to_event(obj, self.name, self.fetched_at, category_hint=page.get("category"))
                if ev and keep(ev) and ev.url not in events:
                    events[ev.url] = ev

        if not found_any:
            if errors and len(errors) == len(pages):
                raise RuntimeError("all pages failed: " + "; ".join(errors)[:250])
            raise NoStructuredData("no schema.org Event JSON-LD found on any start URL")
        return list(events.values())


def _keyword_filter(keyword: str | list[str] | None):
    """Search pages (e.g. allevents.in/bangalore/poker) mix in loosely related events."""
    if not keyword:
        return lambda ev: True
    words = [keyword] if isinstance(keyword, str) else list(keyword)
    pattern = re.compile(r"(?<![\w-])(?:" + "|".join(re.escape(w) for w in words) + r")(?![\w-])", re.I)
    return lambda ev: bool(pattern.search(ev.title) or pattern.search(ev.description or ""))


# ---------------------------------------------------------------------------
# Extraction
# ---------------------------------------------------------------------------


def extract_jsonld(page_html: str, base_url: str = "") -> list[Any]:
    try:
        return JsonLdExtractor().extract(page_html, base_url=base_url)
    except Exception as exc:  # malformed page: treat as no data
        log.warning("JSON-LD extraction failed for %s: %s", base_url, exc)
        return []


def _types(obj: dict) -> list[str]:
    t = obj.get("@type", [])
    return [str(x).rsplit("/", 1)[-1] for x in (t if isinstance(t, list) else [t])]


def _is_event(obj: dict) -> bool:
    return any(t == "Event" or t.endswith("Event") or t == "Festival" for t in _types(obj))


def event_objects(data: Any) -> Iterable[dict]:
    """Every Event-typed object, looking inside @graph, ItemList, ListItem.item and arrays."""
    if isinstance(data, list):
        for x in data:
            yield from event_objects(x)
    elif isinstance(data, dict):
        if _is_event(data):
            yield data
            return
        for key in ("@graph", "itemListElement", "item", "mainEntity", "event", "events"):
            if key in data:
                yield from event_objects(data[key])


# ---------------------------------------------------------------------------
# Mapping
# ---------------------------------------------------------------------------


def _first(value: Any) -> Any:
    if isinstance(value, list):
        return value[0] if value else None
    return value


def _text(value: Any) -> str:
    value = _first(value)
    return html.unescape(str(value)).strip() if value not in (None, "") else ""


def _parse_dt(value: Any) -> tuple[datetime | None, bool]:
    """ISO date or datetime -> (IST datetime, all_day)."""
    s = _text(value)
    if not s:
        return None, False
    try:
        if len(s) == 10:  # YYYY-MM-DD
            return to_ist(date.fromisoformat(s))
        dt = dtparser.isoparse(s)
    except (ValueError, OverflowError):
        return None, False
    return to_ist(dt)


def _image(value: Any) -> str | None:
    if isinstance(value, list):  # prefer a landscape image when several are given
        wide = [v for v in value if isinstance(v, str) and ("horizontal" in v or "landscape" in v)]
        value = wide[0] if wide else _first(value)
    if isinstance(value, dict):
        value = value.get("url") or value.get("contentUrl")
    return str(value) if value else None


def _address(addr: Any) -> str | None:
    if isinstance(addr, str):
        return addr.strip() or None
    if not isinstance(addr, dict):
        return None
    parts: list[str] = []
    for key in ("streetAddress", "addressLocality", "addressRegion", "postalCode"):
        for piece in _text(addr.get(key)).split(","):
            piece = piece.strip()
            if piece and piece.lower() not in (p.lower() for p in parts):
                parts.append(piece)
    return ", ".join(parts) or None


def _location(obj: dict) -> tuple[str | None, str | None, float | None, float | None, bool]:
    """-> venue, address, lat, lon, is_online"""
    locs = obj.get("location")
    locs = locs if isinstance(locs, list) else [locs] if locs else []
    venue = address = None
    lat = lon = None
    online = "OnlineEventAttendanceMode" in _text(obj.get("eventAttendanceMode"))
    for loc in locs:
        if isinstance(loc, str):
            address = address or loc
            continue
        if not isinstance(loc, dict):
            continue
        if "VirtualLocation" in _types(loc):
            online = True
            continue
        venue = venue or _text(loc.get("name")) or None
        address = address or _address(loc.get("address"))
        geo = loc.get("geo")
        if isinstance(geo, dict) and lat is None:
            try:
                lat, lon = float(geo["latitude"]), float(geo["longitude"])
            except (KeyError, TypeError, ValueError):
                pass
    if online and not venue:
        venue = "Online"
    return venue, address, lat, lon, online


def _price(offers: Any) -> tuple[str | None, bool | None]:
    offers = offers if isinstance(offers, list) else [offers] if offers else []
    prices: list[float] = []
    currency = ""
    for off in offers:
        if not isinstance(off, dict):
            continue
        currency = currency or _text(off.get("priceCurrency"))
        for key in ("price", "lowPrice"):
            try:
                if off.get(key) not in (None, ""):
                    prices.append(float(str(off[key]).replace(",", "")))
            except ValueError:
                pass
    if not prices:
        return None, None
    low, high = min(prices), max(prices)
    symbol = "₹" if currency in ("", "INR") else f"{currency} "
    if high == 0:
        return "Free", True
    if low == 0:
        return f"Free – {symbol}{high:,.0f}", True
    many = len(set(prices)) > 1 or any(isinstance(o, dict) and o.get("lowPrice") for o in offers)
    amount = f"{symbol}{low:,.0f}"
    return (f"{amount} onwards" if many else amount), False


def to_event(obj: dict, source: str, fetched_at: str, category_hint: str | None = None) -> Event | None:
    if "Cancelled" in _text(obj.get("eventStatus")):
        return None
    title = clean_text(_text(obj.get("name")), limit=200)
    url = _text(obj.get("url"))
    offer = _first(obj.get("offers"))
    if not url and isinstance(offer, dict):
        url = _text(offer.get("url"))
    start, all_day = _parse_dt(obj.get("startDate"))
    if not (title and url and start):
        return None
    end, end_is_date = _parse_dt(obj.get("endDate"))
    if end is not None and end_is_date:
        end = datetime.combine(end.date(), time(23, 59, 59), IST)
    if all_day and end is None:
        end = datetime.combine(start.date(), time(23, 59, 59), IST)
    if end is not None and end < start:
        end = None

    venue, address, lat, lon, online = _location(obj)
    price, is_free = _price(obj.get("offers"))

    category = "other"
    for t in _types(obj):
        if t in TYPE_CATEGORY:
            category = TYPE_CATEGORY[t]
            break
    else:
        if category_hint in CATEGORIES:
            category = category_hint

    return Event(
        id=make_id(source, url),
        title=title,
        description=clean_text(_text(obj.get("description"))),
        start=iso(start),
        end=iso(end) if end else None,
        all_day=all_day,
        time_known=not all_day,  # schema.org Events with only a date still happen at some time
        venue=venue,
        address=address,
        lat=lat,
        lon=lon,
        is_online=online,
        category=category,
        price=price,
        is_free=is_free,
        url=url,
        image=_image(obj.get("image")),
        source=source,
        fetched_at=fetched_at,
    )
