from ingest.dedupe import dedupe
from ingest.models import Event


def ev(id, source, title, start="2026-12-01T18:00:00+05:30", **kw) -> Event:
    return Event(id=id, title=title, start=start, url=f"https://{source}.example/{id}", source=source, **kw)


def test_merges_similar_titles_close_in_time_and_keeps_richer_record():
    a = ev("a", "luma-bengaluru", "GenAI Builders Meetup Bangalore", venue="Bhive Koramangala")
    b = ev(
        "b",
        "hasgeek",
        "GenAI Builders Meetup",
        start="2026-12-01T18:20:00+05:30",
        venue="Bhive, Koramangala",
        description="Longer text",
        price="Free",
        image="https://img",
    )
    out = dedupe([a, b])
    assert len(out) == 1
    assert out[0].id == "b"
    assert out[0].also_on == ["luma-bengaluru"]


def test_tie_keeps_first_and_lists_other():
    a = ev("a", "src-a", "Python Meetup")
    b = ev("b", "src-b", "Python Meetup")
    out = dedupe([a, b])
    assert len(out) == 1 and out[0].source == "src-a" and out[0].also_on == ["src-b"]


def test_not_merged_when_far_apart_in_time():
    a = ev("a", "x", "Python Meetup")
    b = ev("b", "y", "Python Meetup", start="2026-12-01T19:00:00+05:30")
    assert len(dedupe([a, b])) == 2


def test_not_merged_when_titles_differ():
    a = ev("a", "x", "Python Meetup")
    b = ev("b", "y", "Stand-up Comedy Night")
    assert len(dedupe([a, b])) == 2


def test_not_merged_when_both_venues_differ():
    a = ev("a", "x", "Python Meetup", venue="Bhive Koramangala")
    b = ev("b", "y", "Python Meetup", venue="Microsoft Signature Building Domlur")
    assert len(dedupe([a, b])) == 2


def test_date_only_listing_merges_into_timed_listing_same_day():
    dated = ev("a", "allevents", "Sonu Nigam - The Revolution India Tour", start="2026-12-06T00:00:00+05:30",
               all_day=True, time_known=False, venue="KTPO Whitefield", image="https://i")
    timed = ev("d", "district", "Sonu Nigam - The Revolution India Tour | Bengaluru",
               start="2026-12-06T19:00:00+05:30", venue="KTPO, Whitefield", price="₹2,099")
    out = dedupe([dated, timed])
    assert len(out) == 1
    assert out[0].source == "district" and out[0].also_on == ["allevents"]


def test_richer_date_only_record_takes_the_time_from_the_timed_one():
    dated = ev("a", "allevents", "Founder Poker Night", start="2026-12-11T00:00:00+05:30",
               end="2026-12-11T23:59:59+05:30", all_day=True, time_known=False, venue="Koramangala",
               address="Koramangala, Bengaluru", image="https://i", price="Free", description="Cards")
    timed = ev("l", "luma", "Founder Poker Night", start="2026-12-11T19:00:00+05:30",
               end="2026-12-11T23:00:00+05:30")
    out = dedupe([dated, timed])
    assert len(out) == 1 and out[0].source == "allevents"  # richer record kept
    assert out[0].start == "2026-12-11T19:00:00+05:30" and out[0].end == "2026-12-11T23:00:00+05:30"
    assert out[0].time_known and not out[0].all_day


def test_date_only_does_not_merge_across_days():
    dated = ev("a", "x", "Python Meetup", start="2026-12-06T00:00:00+05:30", all_day=True, time_known=False)
    timed = ev("b", "y", "Python Meetup", start="2026-12-07T10:00:00+05:30")
    assert len(dedupe([dated, timed])) == 2


def test_three_way_merge_collects_all_sources():
    a = ev("a", "x", "Python Meetup")
    b = ev("b", "y", "Python Meetup", description="more")
    c = ev("c", "z", "Python Meetup")
    out = dedupe([a, b, c])
    assert len(out) == 1
    assert out[0].id == "b"
    assert out[0].also_on == ["x", "z"]
