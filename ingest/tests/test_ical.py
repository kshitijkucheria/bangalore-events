from ingest.sources.ical import parse_ical

FETCHED = "2026-11-27T10:00:00+05:30"


def _parse(fixtures):
    events = parse_ical((fixtures / "sample.ics").read_bytes(), source="test", fetched_at=FETCHED)
    return {e.title: e for e in events}


def test_utc_converted_to_ist_and_url_from_description(fixtures):
    ev = _parse(fixtures)["AI Builders Meetup"]
    assert ev.start == "2026-12-01T18:30:00+05:30"
    assert ev.end == "2026-12-01T21:00:00+05:30"
    assert ev.url == "https://luma.com/abc123"
    assert "Get up-to-date" not in ev.description
    assert ev.description.startswith("Join us for demos")
    assert ev.venue == "Bhive Workspace"
    assert "Koramangala" in ev.address
    assert ev.is_online is False


def test_tzid_and_url_property(fixtures):
    ev = _parse(fixtures)["Founders Breakfast"]
    assert ev.start == "2026-12-02T08:30:00+05:30"
    assert ev.url == "https://example.com/founders-breakfast"


def test_naive_datetime_is_ist(fixtures):
    ev = _parse(fixtures)["Floating Time Jam"]
    assert ev.start == "2026-12-03T19:00:00+05:30"
    assert ev.url == "https://example.com/jam"
    assert ev.venue == "Some Cafe" and ev.address is None


def test_other_timezone_converted(fixtures):
    ev = _parse(fixtures)["New York Time Event"]
    # 09:00 EST = 14:00 UTC = 19:30 IST
    assert ev.start == "2026-12-10T19:30:00+05:30"


def test_all_day_event(fixtures):
    ev = _parse(fixtures)["Bengaluru Art Weekend"]
    assert ev.all_day is True
    assert ev.start == "2026-12-05T00:00:00+05:30"
    # DTEND is exclusive (7th) -> last second of the 6th
    assert ev.end == "2026-12-06T23:59:59+05:30"


def test_video_link_location_is_online(fixtures):
    ev = _parse(fixtures)["Remote Python Study Group"]
    assert ev.is_online is True
    assert ev.venue == "Online"
    assert ev.url == "https://luma.com/py-study"  # zoom link skipped as event url


def test_empty_location_with_online_description(fixtures):
    ev = _parse(fixtures)["Women in Tech Webinar"]
    assert ev.is_online is True
    assert ev.end is None


def test_geo_parsed(fixtures):
    ev = _parse(fixtures)["Cubbon Park Run"]
    assert ev.lat == 12.9763 and ev.lon == 77.5929


def test_cancelled_and_linkless_events_skipped(fixtures):
    titles = _parse(fixtures)
    assert "Cancelled Thing" not in titles
    assert "No Link Event" not in titles


def test_luma_hidden_address(fixtures):
    """Luma puts the event URL in LOCATION when the host hides the address."""
    ev = _parse(fixtures)["Hidden Address Mixer"]
    assert ev.url == "https://luma.com/hidden1"
    assert ev.venue is None and ev.address is None
    assert ev.is_online is False
    assert (ev.lat, ev.lon) == (12.9696, 77.6128)
    assert ev.description.startswith("A founders mixer.")
    assert "Address:" not in ev.description


def test_luma_address_block_stripped(fixtures):
    ev = _parse(fixtures)["Builders Day"]
    assert ev.description == "Bring a laptop."
    assert ev.venue == "WeWork Galaxy"


def test_ids_are_stable(fixtures):
    a = _parse(fixtures)["AI Builders Meetup"].id
    b = _parse(fixtures)["AI Builders Meetup"].id
    assert a == b and len(a) == 16
