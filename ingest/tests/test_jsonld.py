import httpx
import pytest

from ingest.sources.jsonld import JsonLdSource, NoStructuredData, event_objects, extract_jsonld, to_event

FETCHED = "2026-11-30T10:00:00+05:30"


def _events(fixtures, name, source="test", hint=None):
    html = (fixtures / name).read_text(encoding="utf-8")
    evs = [to_event(o, source, FETCHED, category_hint=hint) for o in event_objects(extract_jsonld(html))]
    return {e.title: e for e in evs if e}


def test_itemlist_event_mapping(fixtures):
    evs = _events(fixtures, "listing_itemlist.html")
    ev = evs["Indie Night & Friends | Bengaluru"]
    assert ev.start == "2026-12-05T19:00:00+05:30"  # 13:30Z -> IST
    assert ev.end == "2026-12-05T22:00:00+05:30"
    assert ev.venue == "The Humming Tree"
    assert ev.address == "100 Feet Rd, Indiranagar, Bengaluru"
    assert (ev.lat, ev.lon) == (12.9711, 77.641)
    assert ev.price == "₹799 onwards" and ev.is_free is False
    assert ev.image == "https://cdn.example/event_cover_image_horizontal/1.jpg"
    assert ev.time_known is True and ev.all_day is False


def test_date_only_is_all_day_with_unknown_time(fixtures):
    ev = _events(fixtures, "listing_itemlist.html")["Big Arena Concert"]
    assert ev.all_day is True and ev.time_known is False
    assert ev.start == "2026-12-12T00:00:00+05:30"
    assert ev.end == "2026-12-12T23:59:59+05:30"
    assert ev.category == "music"  # from MusicEvent
    assert ev.price is None
    assert ev.address == "NICE Grounds: Bengaluru, Bangalore, KA, India"  # repeated parts dropped


def test_free_offer_and_string_address(fixtures):
    ev = _events(fixtures, "listing_itemlist.html")["Free Community Cleanup"]
    assert ev.price == "Free" and ev.is_free is True
    assert ev.address == "Kasturba Rd, Bengaluru"


def test_cancelled_and_linkless_skipped(fixtures):
    titles = _events(fixtures, "listing_itemlist.html")
    assert "Called Off Show" not in titles
    assert "No Link Event" not in titles
    assert len(titles) == 3


def test_graph_subtypes_aggregate_offer_and_online(fixtures):
    evs = _events(fixtures, "listing_graph.html")
    standup = evs["Late Night Stand-up"]
    assert standup.category == "comedy"
    assert standup.price == "₹499 onwards"
    assert standup.description == "Laughs & more"
    assert standup.image == "https://other.example/img.jpg"
    talk = evs["Remote Design Talk"]
    assert talk.is_online and talk.venue == "Online"


def test_category_hint_applies_when_type_is_generic(fixtures):
    evs = _events(fixtures, "listing_itemlist.html", hint="music")
    assert evs["Indie Night & Friends | Bengaluru"].category == "music"
    evs = _events(fixtures, "listing_graph.html", hint="food")
    assert evs["Late Night Stand-up"].category == "comedy"  # subtype beats the page hint


# --- the source itself -----------------------------------------------------


class FakeFetcher:
    def __init__(self, pages):
        self.pages = pages
        self.calls = []

    def get(self, url):
        self.calls.append(url)
        body = self.pages[url]
        if isinstance(body, Exception):
            raise body
        return httpx.Response(200, text=body, request=httpx.Request("GET", url))


def _source(fetcher, start_urls, max_pages=None):
    cfg = {"name": "site", "type": "jsonld", "start_urls": start_urls}
    if max_pages is not None:
        cfg["max_pages"] = max_pages
    return JsonLdSource(cfg, fetcher, FETCHED)


def test_source_combines_pages_dedupes_urls_and_respects_max_pages(fixtures):
    a = (fixtures / "listing_itemlist.html").read_text(encoding="utf-8")
    b = (fixtures / "listing_graph.html").read_text(encoding="utf-8")
    f = FakeFetcher({"https://s/1": a, "https://s/2": a, "https://s/3": b, "https://s/4": b})
    src = _source(f, [{"url": "https://s/1", "category": "music"}, "https://s/2", "https://s/3", "https://s/4"])
    evs = src.fetch()
    assert f.calls == ["https://s/1", "https://s/2", "https://s/3"]  # default max_pages = 3
    assert len(evs) == 5  # 3 from the first page (repeated on page 2) + 2
    by_title = {e.title: e for e in evs}
    assert by_title["Indie Night & Friends | Bengaluru"].category == "music"  # first page's hint wins


def test_source_keeps_going_when_one_page_fails(fixtures):
    b = (fixtures / "listing_graph.html").read_text(encoding="utf-8")
    f = FakeFetcher({"https://s/1": httpx.ConnectError("down"), "https://s/2": b})
    assert len(_source(f, ["https://s/1", "https://s/2"]).fetch()) == 2


def test_source_without_jsonld_reports_it():
    f = FakeFetcher({"https://s/1": "<html><body><div class='event'>Gig</div></body></html>"})
    with pytest.raises(NoStructuredData):
        _source(f, ["https://s/1"]).fetch()


def test_source_all_pages_failing_raises():
    f = FakeFetcher({"https://s/1": httpx.ConnectError("down")})
    with pytest.raises(RuntimeError):
        _source(f, ["https://s/1"]).fetch()


def test_keyword_keeps_only_matching_events(fixtures):
    a = (fixtures / "listing_itemlist.html").read_text(encoding="utf-8")
    f = FakeFetcher({"https://s/search": a})
    src = _source(f, [{"url": "https://s/search", "category": "games", "keyword": "cleanup"}])
    evs = src.fetch()
    assert [e.title for e in evs] == ["Free Community Cleanup"]
    assert evs[0].category == "games"
    # a list of words works too
    f2 = FakeFetcher({"https://s/search": a})
    src2 = _source(f2, [{"url": "https://s/search", "keyword": ["indie", "arena"]}])
    assert sorted(e.title for e in src2.fetch()) == ["Big Arena Concert", "Indie Night & Friends | Bengaluru"]
