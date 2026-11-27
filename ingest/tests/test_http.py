import httpx
import pytest

from ingest.http import PoliteFetcher, RobotsDisallowed


class FakeClock:
    def __init__(self):
        self.t = 0.0
        self.sleeps = []

    def clock(self):
        return self.t

    def sleep(self, s):
        self.sleeps.append(s)
        self.t += s


def make_fetcher(handler):
    clock = FakeClock()
    client = httpx.Client(transport=httpx.MockTransport(handler))
    f = PoliteFetcher(user_agent="test-bot/1.0", client=client, sleep=clock.sleep, clock=clock.clock)
    return f, clock


def test_sends_user_agent_respects_robots_and_rate_limit():
    seen = []

    def handler(request):
        seen.append((request.url.path, request.headers["User-Agent"]))
        if request.url.path == "/robots.txt":
            return httpx.Response(200, text="User-agent: *\nDisallow: /private\n")
        return httpx.Response(200, text="ok")

    f, clock = make_fetcher(handler)
    assert f.get("https://h.test/feed.ics").text == "ok"
    with pytest.raises(RobotsDisallowed):
        f.get("https://h.test/private/x")
    assert all(ua == "test-bot/1.0" for _, ua in seen)
    # robots + feed on the same host: second request waited ~2s
    assert clock.sleeps and clock.sleeps[0] == pytest.approx(2.0)


def test_missing_robots_means_allowed():
    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(200, text="ok")

    f, _ = make_fetcher(handler)
    assert f.get("https://h.test/a").text == "ok"


def test_retries_on_503_then_succeeds():
    calls = {"n": 0}

    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        calls["n"] += 1
        return httpx.Response(503) if calls["n"] < 3 else httpx.Response(200, text="ok")

    f, clock = make_fetcher(handler)
    assert f.get("https://h.test/a").text == "ok"
    assert calls["n"] == 3


def test_gives_up_after_retries():
    def handler(request):
        if request.url.path == "/robots.txt":
            return httpx.Response(404)
        return httpx.Response(500)

    f, _ = make_fetcher(handler)
    with pytest.raises(httpx.HTTPStatusError):
        f.get("https://h.test/a")
