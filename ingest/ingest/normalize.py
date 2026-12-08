"""Timezones, Bangalore filter, area + category tagging, text cleanup."""

from __future__ import annotations

import html
import math
import re
from datetime import date, datetime, time, timedelta, timezone, tzinfo

from .models import CATEGORIES, Event

# India has no DST, so a fixed offset is exact and needs no tz database.
IST = timezone(timedelta(hours=5, minutes=30), "IST")

BANGALORE_CENTER = (12.9716, 77.5946)
BANGALORE_RADIUS_KM = 40.0
WINDOW_DAYS = 60

_CITY_RE = re.compile(r"\b(bengaluru|bangalore|bengalooru|banglore)\b", re.I)

# ---------------------------------------------------------------------------
# Areas. Canonical name -> spellings to look for. Extend freely.
# ---------------------------------------------------------------------------
AREAS: dict[str, list[str]] = {
    "Koramangala": ["Koramangala"],
    "Indiranagar": ["Indiranagar", "Indira Nagar"],
    "HSR Layout": ["HSR Layout", "HSR"],
    "Whitefield": ["Whitefield"],
    "JP Nagar": ["JP Nagar", "J.P. Nagar", "J P Nagar", "Jayaprakash Nagar"],
    "Jayanagar": ["Jayanagar", "Jaya Nagar"],
    "BTM Layout": ["BTM Layout", "BTM"],
    "MG Road": ["MG Road", "M.G. Road", "M G Road", "Mahatma Gandhi Road"],
    "Church Street": ["Church Street", "Church St"],
    "Malleshwaram": ["Malleshwaram", "Malleswaram"],
    "Hebbal": ["Hebbal"],
    "Electronic City": ["Electronic City", "Electronics City"],
    "Bellandur": ["Bellandur"],
    "Marathahalli": ["Marathahalli", "Marathalli"],
    "Sarjapur Road": ["Sarjapur Road", "Sarjapura Road", "Sarjapur Main Road"],
    "Yelahanka": ["Yelahanka"],
    "Basavanagudi": ["Basavanagudi"],
    "Rajajinagar": ["Rajajinagar", "Rajaji Nagar"],
    "Domlur": ["Domlur"],
    "Ulsoor": ["Ulsoor", "Halasuru"],
}

_AREA_PATTERNS = [
    (area, re.compile(r"(?<![\w.])" + re.escape(alias) + r"(?![\w])", re.I))
    for area, aliases in AREAS.items()
    for alias in aliases
]

# ---------------------------------------------------------------------------
# Categories. Simple keyword rules, matched as whole words, case-insensitive.
#  1. If the title names an activity (ACTIVITY_CATEGORIES, checked in that order),
#     that wins: "Yoga for Founders" is wellness, not startup.
#  2. Otherwise score every category: title hit = 3, description hit = 1.
#     Highest wins; ties go to the category listed first. No hits -> "other".
# ---------------------------------------------------------------------------
CATEGORY_KEYWORDS: dict[str, list[str]] = {
    "comedy": ["comedy", "stand-up", "standup", "comedian", "improv", "roast", "open mic"],
    "music": ["concert", "gig", "live music", "dj", "band", "jam session", "acoustic", "singer", "rap",
              "hip hop", "techno", "edm", "karaoke", "orchestra", "sufi", "carnatic", "hindustani", "music"],
    "sports": ["running", "runners", "run club", "marathon", "cycling", "cricket", "football", "badminton",
               "pickleball", "trek", "trekking", "hike", "climbing", "sports", "tournament", "5k", "10k",
               "swim", "swimming"],
    "wellness": ["yoga", "meditation", "wellness", "mindfulness", "breathwork", "sound bath", "mental health",
                 "therapy", "fitness", "healing", "retreat", "pilates"],
    "food": ["food", "tasting", "wine", "beer", "brewery", "cooking", "baking", "chef", "culinary",
             "supper club", "potluck", "food walk"],
    "arts": ["arts", "artist", "artists", "art exhibition", "art show", "exhibition", "gallery", "painting",
             "theatre", "theater", "poetry", "film", "screening", "photography", "photo walk", "heritage walk",
             "dance", "literature", "museum", "storytelling", "pottery", "sketching"],
    "workshop": ["workshop", "masterclass", "master class", "hands-on", "bootcamp", "course", "training",
                 "learn to"],
    "startup": ["startup", "startups", "founder", "founders", "vc", "venture", "fundraising", "pitch",
                "investor", "investors", "angel", "entrepreneur", "entrepreneurs", "saas", "gtm", "demo day"],
    "tech": ["ai", "ml", "machine learning", "llm", "llms", "genai", "gen-ai", "gen ai", "agents", "agentic",
             "developer", "developers", "devs", "coding", "python", "javascript", "react", "kubernetes",
             "cloud", "aws", "data", "hackathon", "buildathon", "web3", "blockchain", "crypto", "open source",
             "api", "software", "engineering", "cybersecurity", "security", "owasp", "devops", "gpu", "tech",
             "android", "ios", "flutter", "product", "design systems"],
    "games": ["poker", "hold'em", "holdem", "texas hold'em", "chess", "board game", "board games",
              "boardgame", "boardgames", "game night", "games night", "game nights", "games nights",
              "mafia", "werewolf", "quiz", "quizzing", "pub quiz", "trivia", "catan", "tabletop", "d&d",
              "dungeons & dragons", "dungeons and dragons", "carrom", "scrabble", "card games", "speedgaming"],
    "community": ["meetup", "community", "networking", "social", "mixer", "volunteer", "book club",
                  "women in", "circle", "gathering", "meet-up"],
}

# Checked against the title first, in this order ("Carnatic Music Quiz" is games).
ACTIVITY_CATEGORIES = ("games", "comedy", "music", "sports", "wellness", "food", "arts", "workshop")

_CATEGORY_PATTERNS = {
    cat: [re.compile(r"(?<![\w-])" + re.escape(kw) + r"(?![\w-])", re.I) for kw in kws]
    for cat, kws in CATEGORY_KEYWORDS.items()
}

ONLINE_HOSTS = (
    "zoom.us",
    "meet.google.com",
    "teams.microsoft.com",
    "teams.live.com",
    "webex.com",
    "youtube.com",
    "youtu.be",
    "streamyard.com",
    "discord.gg",
    "discord.com",
    "twitch.tv",
    "gather.town",
    "hopin.com",
    "airmeet.com",
)

_ONLINE_TEXT_RE = re.compile(
    r"\b(online event|virtual event|this is an online|join online|webinar|via zoom|on zoom|zoom link|"
    r"google meet|livestream|live stream|held online|fully online|100% online)\b",
    re.I,
)

URL_RE = re.compile(r"https?://[^\s<>\"')\]]+", re.I)


# ---------------------------------------------------------------------------
# Time
# ---------------------------------------------------------------------------


def to_ist(value: date | datetime, naive_tz: tzinfo = IST) -> tuple[datetime, bool]:
    """Convert an iCal-ish date/datetime to an aware IST datetime.

    Returns (datetime, all_day). A bare date becomes midnight IST, all_day=True.
    Naive datetimes are interpreted in `naive_tz` (default IST)."""
    if isinstance(value, datetime):
        if value.tzinfo is None or value.tzinfo.utcoffset(value) is None:
            value = value.replace(tzinfo=naive_tz)
        return value.astimezone(IST), False
    return datetime.combine(value, time(0, 0), IST), True


def iso(dt: datetime) -> str:
    return dt.astimezone(IST).isoformat(timespec="seconds")


def now_ist() -> datetime:
    return datetime.now(IST).replace(microsecond=0)


def in_window(event: Event, now: datetime, days: int = WINDOW_DAYS) -> bool:
    """Not ended yet, and starts within the next `days` days."""
    return event.effective_end() > now and event.start_dt <= now + timedelta(days=days)


# ---------------------------------------------------------------------------
# Place
# ---------------------------------------------------------------------------


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def is_bangalore(event: Event, source_is_bangalore: bool = False) -> bool:
    if event.lat is not None and event.lon is not None:
        if haversine_km(event.lat, event.lon, *BANGALORE_CENTER) <= BANGALORE_RADIUS_KM:
            return True
    place = " ".join(x for x in (event.venue, event.address) if x)
    if _CITY_RE.search(place):
        return True
    if event.is_online and source_is_bangalore:
        return True
    # No place at all (Meetup iCal feeds omit LOCATION; some Luma events hide it):
    # trust a Bangalore-only feed, or a title that names the city.
    if not place and event.lat is None and not event.is_online:
        return source_is_bangalore or bool(_CITY_RE.search(event.title or ""))
    return False


def tag_area(*texts: str | None) -> str | None:
    """First known area found, checking texts in order and earliest position first."""
    for text in texts:
        if not text:
            continue
        best: tuple[int, str] | None = None
        for area, pattern in _AREA_PATTERNS:
            m = pattern.search(text)
            if m and (best is None or m.start() < best[0]):
                best = (m.start(), area)
        if best:
            return best[1]
    return None


def is_online_url(url: str) -> bool:
    host = re.sub(r"^https?://", "", url.strip(), flags=re.I).split("/")[0].lower()
    return any(host == h or host.endswith("." + h) for h in ONLINE_HOSTS)


def text_says_online(text: str | None) -> bool:
    return bool(text and _ONLINE_TEXT_RE.search(text))


# ---------------------------------------------------------------------------
# Category
# ---------------------------------------------------------------------------


def title_is_games(title: str | None) -> bool:
    return bool(title) and any(p.search(title) for p in _CATEGORY_PATTERNS["games"])


def tag_category(title: str, description: str = "") -> str:
    for cat in ACTIVITY_CATEGORIES:
        if any(p.search(title) for p in _CATEGORY_PATTERNS[cat]):
            return cat
    best_cat, best_score = "other", 0
    for cat, patterns in _CATEGORY_PATTERNS.items():
        score = 0
        for p in patterns:
            if p.search(title):
                score += 3
            if description and p.search(description):
                score += 1
        if score > best_score:
            best_cat, best_score = cat, score
    return best_cat if best_cat in CATEGORIES else "other"


# ---------------------------------------------------------------------------
# Text
# ---------------------------------------------------------------------------

_TAG_RE = re.compile(r"<[^>]+>")
_BR_RE = re.compile(r"<\s*(br|/p|/div|/li|/h\d)\s*/?>", re.I)


def clean_text(text: str | None, limit: int = 500) -> str:
    """HTML -> plain text, collapse whitespace, trim to ~limit chars on a word boundary."""
    if not text:
        return ""
    text = _BR_RE.sub("\n", text)
    text = _TAG_RE.sub("", text)
    text = html.unescape(text)
    lines = [re.sub(r"[ \t ]+", " ", ln).strip() for ln in text.splitlines()]
    text = "\n".join(ln for ln in lines if ln)
    if len(text) > limit:
        cut = text[:limit].rsplit(" ", 1)[0].rstrip(" ,.;:-")
        text = cut + "…"
    return text


def normalize_event(event: Event) -> Event:
    """Fill derived fields (area, category) in place and return the event."""
    if event.area is None:
        event.area = tag_area(event.venue, event.address)
    if event.category not in CATEGORIES or event.category == "other":
        event.category = tag_category(event.title, event.description)
    elif title_is_games(event.title):
        # A poker or chess night beats a source's page-level hint (e.g. District "sports").
        event.category = "games"
    return event
