from datetime import datetime

from ingest.models import Event
from ingest.normalize import IST, in_window, is_bangalore, tag_area, tag_category


def ev(**kw) -> Event:
    base = dict(id="x", title="T", start="2026-12-01T18:00:00+05:30", url="https://e.com", source="s")
    base.update(kw)
    return Event(**base)


# --- Bangalore filter ------------------------------------------------------


def test_coordinates_inside_radius():
    assert is_bangalore(ev(lat=12.93, lon=77.62))  # Koramangala


def test_coordinates_outside_radius():
    assert not is_bangalore(ev(lat=12.2958, lon=76.6394, venue="Mysore Palace"))  # Mysuru


def test_city_name_in_address():
    assert is_bangalore(ev(venue="Cafe", address="12 Main Rd, Bengaluru 560001"))
    assert is_bangalore(ev(venue="Bangalore International Centre"))


def test_other_city_rejected():
    assert not is_bangalore(ev(venue="Social", address="Hauz Khas, New Delhi"))


def test_online_only_passes_for_bangalore_specific_source():
    online = ev(venue="Online", is_online=True)
    assert is_bangalore(online, source_is_bangalore=True)
    assert not is_bangalore(online, source_is_bangalore=False)


def test_no_location_trusts_bangalore_feed_or_city_in_title():
    # Meetup iCal feeds carry no LOCATION or GEO at all.
    assert is_bangalore(ev(title="Python Meetup"), source_is_bangalore=True)
    assert not is_bangalore(ev(title="Python Meetup"), source_is_bangalore=False)
    assert is_bangalore(ev(title="Pub Meetup Bengaluru"), source_is_bangalore=False)
    # a known place elsewhere still loses, even from a Bangalore feed
    assert not is_bangalore(ev(venue="Social", address="Hauz Khas, New Delhi"), source_is_bangalore=True)



# --- Area tagging -----------------------------------------------------------


def test_area_found_in_address():
    assert tag_area("Bhive", "Bhive, 5th Block, Koramangala, Bengaluru") == "Koramangala"


def test_area_aliases():
    assert tag_area("Halasuru Lake") == "Ulsoor"
    assert tag_area("27th Main, HSR, Bengaluru") == "HSR Layout"
    assert tag_area("J.P. Nagar 6th Phase") == "JP Nagar"


def test_area_prefers_venue_then_earliest_match():
    assert tag_area("WeWork Bellandur", "Outer Ring Road, Marathahalli") == "Bellandur"
    assert tag_area(None, "Hebbal, near Yelahanka") == "Hebbal"


def test_area_none_and_no_partial_words():
    assert tag_area("Some Cafe", "Bengaluru") is None
    assert tag_area("BTMX Labs") is None


# --- Category ----------------------------------------------------------------


def test_category_rules():
    assert tag_category("Stand-up Comedy Night") == "comedy"
    assert tag_category("GenAI Builders Meetup") == "tech"
    assert tag_category("Founders & Investors Mixer") == "startup"
    assert tag_category("Sunday Yoga in the Park") == "wellness"
    assert tag_category("Something mysterious") == "other"


def test_activity_in_title_beats_audience():
    assert tag_category("The Sunday Stretch: Yoga for Founders & GTM Folks") == "wellness"
    assert tag_category("Lakehouse build workshop", "data engineers, bring a laptop") == "workshop"
    assert tag_category("BLR Photo Walk | Cox Town") == "arts"


def test_no_false_hits_on_common_words():
    assert tag_category("Paint your heart out") == "other"  # no "art" inside "heart"
    assert tag_category("State of the Art AI Summit") == "tech"
    assert tag_category("Run LLMs locally") == "tech"


# --- Time window -------------------------------------------------------------

NOW = datetime(2026, 11, 27, 12, 0, tzinfo=IST)


def test_window_keeps_upcoming_and_ongoing():
    assert in_window(ev(start="2026-11-28T10:00:00+05:30"), NOW)
    assert in_window(ev(start="2026-11-27T10:00:00+05:30", end="2026-11-27T13:00:00+05:30"), NOW)


def test_window_drops_ended_and_far_future():
    assert not in_window(ev(start="2026-11-27T08:00:00+05:30", end="2026-11-27T09:00:00+05:30"), NOW)
    assert not in_window(ev(start="2026-11-27T07:00:00+05:30"), NOW)  # no end: assume 3h
    assert not in_window(ev(start="2027-02-01T10:00:00+05:30"), NOW)


def test_games_category():
    assert tag_category("Founder Poker Night") == "games"
    assert tag_category("Chidvilasa: A Karnatik-Music Quiz") == "games"
    assert tag_category("Board Games Night at Dialogues Cafe") == "games"
    assert tag_category("Game development meetup") != "games"  # plain "game" is not enough


def test_games_title_beats_page_hint():
    from ingest.normalize import normalize_event
    chess = ev(title="The Chess Nexus - Curated Chess & Social Experience", category="sports")
    assert normalize_event(chess).category == "games"
    run = ev(title="Sunday 5k", category="sports")
    assert normalize_event(run).category == "sports"
