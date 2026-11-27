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


def test_three_way_merge_collects_all_sources():
    a = ev("a", "x", "Python Meetup")
    b = ev("b", "y", "Python Meetup", description="more")
    c = ev("c", "z", "Python Meetup")
    out = dedupe([a, b, c])
    assert len(out) == 1
    assert out[0].id == "b"
    assert out[0].also_on == ["x", "z"]
