"""robots.txt rules as RFC 9309 / Google describe them.

Python's urllib.robotparser ignores `*` and `$` wildcards and uses first-match
instead of longest-match, so rules like `Disallow: /*?` would be silently skipped.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from urllib.parse import urlsplit


@dataclass
class _Group:
    agents: list[str] = field(default_factory=list)
    rules: list[tuple[bool, str, re.Pattern[str]]] = field(default_factory=list)  # (allow, raw, regex)
    crawl_delay: float | None = None


def _compile(pattern: str) -> re.Pattern[str]:
    anchored = pattern.endswith("$")
    if anchored:
        pattern = pattern[:-1]
    regex = ".*".join(re.escape(part) for part in pattern.split("*"))
    return re.compile(regex + ("$" if anchored else ""))


class RobotsRules:
    def __init__(self, text: str, user_agent: str) -> None:
        self.token = user_agent.split("/")[0].strip().lower()
        groups: list[_Group] = []
        current: _Group | None = None
        last_was_agent = False

        for raw in text.splitlines():
            line = raw.split("#", 1)[0].strip()
            if ":" not in line:
                continue
            key, value = (x.strip() for x in line.split(":", 1))
            key = key.lower()
            if key == "user-agent":
                if current is None or not last_was_agent:
                    current = _Group()
                    groups.append(current)
                current.agents.append(value.lower())
                last_was_agent = True
                continue
            last_was_agent = False
            if current is None:
                continue
            if key in ("allow", "disallow"):
                if value:  # an empty Disallow means "allow everything"
                    current.rules.append((key == "allow", value, _compile(value)))
            elif key == "crawl-delay":
                try:
                    current.crawl_delay = float(value)
                except ValueError:
                    pass

        self.group = self._pick(groups)

    def _pick(self, groups: list[_Group]) -> _Group | None:
        """The groups naming our product token most specifically, else the `*` groups.

        RFC 9309 2.2.1: several groups matching the same agent are combined into one
        (sites like Meetup repeat `User-agent: *` many times).
        """
        best_len = 0
        named: list[_Group] = []
        star: list[_Group] = []
        for g in groups:
            match_len = max((len(a) for a in g.agents if a and a != "*" and a in self.token), default=0)
            if match_len > best_len:
                best_len, named = match_len, [g]
            elif match_len and match_len == best_len:
                named.append(g)
            if "*" in g.agents:
                star.append(g)
        chosen = named or star
        if not chosen:
            return None
        merged = _Group(agents=[a for g in chosen for a in g.agents])
        for g in chosen:
            merged.rules.extend(g.rules)
            if g.crawl_delay is not None:
                merged.crawl_delay = max(merged.crawl_delay or 0.0, g.crawl_delay)
        return merged

    @property
    def crawl_delay(self) -> float | None:
        return self.group.crawl_delay if self.group else None

    def allowed(self, url: str) -> bool:
        if not self.group:
            return True
        parts = urlsplit(url)
        target = (parts.path or "/") + (f"?{parts.query}" if parts.query else "")
        verdict: tuple[int, bool] | None = None  # (pattern length, allow)
        for allow, raw, regex in self.group.rules:
            if regex.match(target):
                length = len(raw)
                # longest match wins; on a tie, allow wins
                if verdict is None or length > verdict[0] or (length == verdict[0] and allow):
                    verdict = (length, allow)
        return True if verdict is None else verdict[1]
