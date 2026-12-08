"""Generic iCal adapter (Luma city feed, Luma community calendars, any .ics)."""

from __future__ import annotations

import logging
import re
from datetime import date, datetime, time, timedelta, tzinfo

from icalendar import Calendar

from ..models import CATEGORIES, Event, make_id
from ..normalize import (
    IST,
    URL_RE,
    clean_text,
    is_online_url,
    iso,
    text_says_online,
    to_ist,
)
from .base import Source

log = logging.getLogger(__name__)

# Lines in descriptions that only carry the event link (Luma adds one at the top).
_LINK_LINE_RE = re.compile(
    r"^\s*(get up-to-date information at|more info(?:rmation)?(?: at)?|event page|details|register|rsvp)"
    r"\s*:?\s*https?://\S+\s*$",
    re.I | re.M,
)
# Luma repeats the location as an "Address:" block at the top of the description.
_ADDRESS_BLOCK_RE = re.compile(r"^\s*Address:[ \t]*\n.*?(?:\n[ \t]*\n|\Z)", re.I | re.S)
_PLACEHOLDER_LOCATIONS = re.compile(r"^(tba|tbd|to be announced|check event page.*|register to see address.*)$", re.I)


class ICalSource(Source):
    def fetch(self) -> list[Event]:
        resp = self.fetcher.get(self.config["url"])
        events = parse_ical(resp.content, source=self.name, fetched_at=self.fetched_at)
        hint = self.config.get("category")  # optional: category for every event in the feed
        if hint in CATEGORIES:
            for ev in events:
                ev.category = hint
        return events


def _naive_tz(cal: Calendar) -> tzinfo:
    name = str(cal.get("X-WR-TIMEZONE", "") or "")
    if name:
        try:
            from zoneinfo import ZoneInfo

            return ZoneInfo(name)
        except Exception:  # unknown zone or no tz database
            log.warning("unknown X-WR-TIMEZONE %r, assuming IST", name)
    return IST


def _first_url(text: str, skip_online: bool = True) -> str | None:
    for m in URL_RE.finditer(text or ""):
        url = m.group(0).rstrip(".,;:")
        if skip_online and is_online_url(url):
            continue
        return url
    return None


def _image(component) -> str | None:
    img = component.get("IMAGE")
    if img:
        return str(img)
    attaches = component.get("ATTACH")
    if attaches is None:
        return None
    if not isinstance(attaches, list):
        attaches = [attaches]
    for att in attaches:
        fmt = str(getattr(att, "params", {}).get("FMTTYPE", ""))
        if fmt.startswith("image/"):
            return str(att)
    return None


def _split_location(location: str) -> tuple[str | None, str | None]:
    """'Venue, street, area, Bengaluru' -> ('Venue', full string)."""
    location = re.sub(r"\s+", " ", location).strip()
    if not location or _PLACEHOLDER_LOCATIONS.match(location):
        return None, None
    if "," in location:
        return location.split(",", 1)[0].strip(), location
    return location, None


def _end_time(component, start: date | datetime, naive_tz: tzinfo) -> tuple[datetime | None, bool]:
    if component.get("DTEND") is not None:
        raw_end = component.decoded("DTEND")
    elif component.get("DURATION") is not None:
        raw_end = start + component.decoded("DURATION")
    else:
        return None, False
    end, end_all_day = to_ist(raw_end, naive_tz)
    if end_all_day:
        # iCal all-day DTEND is exclusive; store the last second of the last day.
        end = end - timedelta(seconds=1)
    return end, end_all_day


def parse_ical(data: bytes | str, source: str, fetched_at: str) -> list[Event]:
    cal = Calendar.from_ical(data)
    naive_tz = _naive_tz(cal)
    events: list[Event] = []
    skipped_no_url = 0

    for comp in cal.walk("VEVENT"):
        if str(comp.get("STATUS", "")).upper() == "CANCELLED":
            continue
        if comp.get("DTSTART") is None:
            continue
        title = clean_text(str(comp.get("SUMMARY", "")), limit=200)
        if not title:
            continue

        raw_start = comp.decoded("DTSTART")
        start, all_day = to_ist(raw_start, naive_tz)
        end, _ = _end_time(comp, raw_start, naive_tz)
        if all_day and end is None:
            end = datetime.combine(start.date(), time(23, 59, 59), IST)

        raw_desc = str(comp.get("DESCRIPTION", "") or "")
        location = str(comp.get("LOCATION", "") or "").strip()

        url = str(comp.get("URL", "") or "").strip() or None
        if not url:
            url = _first_url(raw_desc)
        if not url and location and URL_RE.fullmatch(location) and not is_online_url(location):
            url = location
        if not url:
            skipped_no_url += 1
            continue

        # Location: a video link means online; any other bare URL is not a place.
        venue = address = None
        is_online = False
        if location and URL_RE.fullmatch(location):
            is_online = is_online_url(location)
        elif location:
            venue, address = _split_location(location)
        if venue is None and address is None and text_says_online(raw_desc):
            is_online = True
        if is_online and venue is None:
            venue = "Online"

        lat = lon = None
        geo = comp.get("GEO")
        if geo is not None:
            try:
                lat, lon = float(geo.latitude), float(geo.longitude)
            except (AttributeError, TypeError, ValueError):
                pass

        description = clean_text(_ADDRESS_BLOCK_RE.sub("", _LINK_LINE_RE.sub("", raw_desc).lstrip(), count=1))
        uid = str(comp.get("UID", "") or "") or url

        events.append(
            Event(
                id=make_id(source, uid),
                title=title,
                description=description,
                start=iso(start),
                end=iso(end) if end else None,
                all_day=all_day,
                venue=venue,
                address=address,
                lat=lat,
                lon=lon,
                is_online=is_online,
                url=url,
                image=_image(comp),
                source=source,
                fetched_at=fetched_at,
            )
        )

    if skipped_no_url:
        log.info("%s: skipped %d events without a link", source, skipped_no_url)
    return events
