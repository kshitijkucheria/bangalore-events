"""Shared polite HTTP fetcher: clear User-Agent, robots.txt, per-host rate limit, retries."""

from __future__ import annotations

import logging
import time
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit

import httpx

from .robots import RobotsRules

log = logging.getLogger(__name__)

DEFAULT_USER_AGENT = "blr-events-bot/0.1 (personal, non-commercial event dashboard)"
RETRY_STATUSES = {429, 500, 502, 503, 504}
MAX_CRAWL_DELAY = 30.0


class RobotsDisallowed(Exception):
    pass


class PoliteFetcher:
    def __init__(
        self,
        user_agent: str = DEFAULT_USER_AGENT,
        min_interval: float = 2.0,
        retries: int = 3,
        backoff: float = 2.0,
        timeout: float = 30.0,
        client: httpx.Client | None = None,
        sleep=time.sleep,
        clock=time.monotonic,
    ) -> None:
        self.user_agent = user_agent
        self.min_interval = min_interval
        self.retries = retries
        self.backoff = backoff
        self._sleep = sleep
        self._clock = clock
        self._client = client or httpx.Client(timeout=timeout, follow_redirects=True)
        self._client.headers["User-Agent"] = user_agent
        self._last_request: dict[str, float] = {}
        self._interval: dict[str, float] = {}  # per host, raised by Crawl-delay
        self._robots: dict[str, RobotsRules | None] = {}

    def close(self) -> None:
        self._client.close()

    # --- rate limiting ---------------------------------------------------

    def _wait_turn(self, host: str) -> None:
        last = self._last_request.get(host)
        if last is not None:
            wait = self._interval.get(host, self.min_interval) - (self._clock() - last)
            if wait > 0:
                self._sleep(wait)
        self._last_request[host] = self._clock()

    # --- robots.txt ------------------------------------------------------

    def _robots_for(self, url: str) -> RobotsRules | None:
        """Returns the rules, or None meaning 'no robots.txt: allowed'.
        Raises RobotsDisallowed if robots.txt forbids everything (401/403)
        or can't be read due to a server/network error."""
        parts = urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin in self._robots:
            return self._robots[origin]

        robots_url = f"{origin}/robots.txt"
        try:
            resp = self._request(robots_url)
        except httpx.HTTPError as exc:
            raise RobotsDisallowed(f"could not read {robots_url}: {exc}") from exc

        rules: RobotsRules | None
        if resp.status_code in (401, 403):
            raise RobotsDisallowed(f"{robots_url} returned {resp.status_code}")
        if resp.status_code >= 500:
            raise RobotsDisallowed(f"{robots_url} returned {resp.status_code}")
        if resp.status_code >= 400:
            rules = None  # no robots.txt -> everything allowed
        else:
            rules = RobotsRules(resp.text, self.user_agent)
            if rules.crawl_delay:
                delay = min(rules.crawl_delay, MAX_CRAWL_DELAY)
                self._interval[parts.netloc] = max(self.min_interval, delay)
        self._robots[origin] = rules
        return rules

    def allowed(self, url: str) -> bool:
        rules = self._robots_for(url)
        return rules is None or rules.allowed(url)

    # --- fetching --------------------------------------------------------

    def _request(self, url: str) -> httpx.Response:
        host = urlsplit(url).netloc
        attempt = 0
        while True:
            self._wait_turn(host)
            try:
                resp = self._client.get(url)
            except httpx.TransportError as exc:
                if attempt >= self.retries:
                    raise
                delay = self.backoff * (2**attempt)
                log.warning("GET %s failed (%s); retrying in %.0fs", url, exc, delay)
            else:
                if resp.status_code not in RETRY_STATUSES or attempt >= self.retries:
                    return resp
                delay = _retry_after(resp) or self.backoff * (2**attempt)
                log.warning("GET %s -> %s; retrying in %.0fs", url, resp.status_code, delay)
            self._sleep(delay)
            attempt += 1

    def get(self, url: str) -> httpx.Response:
        if not self.allowed(url):
            raise RobotsDisallowed(f"robots.txt disallows {url}")
        resp = self._request(url)
        resp.raise_for_status()
        return resp


def _retry_after(resp: httpx.Response) -> float | None:
    value = resp.headers.get("Retry-After")
    if not value:
        return None
    try:
        return min(float(value), 120.0)
    except ValueError:
        try:
            dt = parsedate_to_datetime(value)
            return max(0.0, min(dt.timestamp() - time.time(), 120.0))
        except (TypeError, ValueError):
            return None
