import json
from datetime import datetime

import pytest

from ingest.models import Event
from ingest.normalize import IST
from ingest.pipeline import main, run
from ingest.sources.base import Source

NOW = datetime(2026, 11, 27, 12, 0, tzinfo=IST)


def make(id, source, title, start, **kw):
    return Event(id=id, title=title, start=start, url=f"https://e.com/{id}", source=source,
                 venue="Hall", address="1 Road, Koramangala, Bengaluru", fetched_at="old", **kw)


class GoodSource(Source):
    def fetch(self):
        return [Event(id="g1", title="Python Meetup", start="2026-12-01T18:00:00+05:30",
                      url="https://e.com/g1", source=self.name, venue="Hall",
                      address="1 Road, Koramangala, Bengaluru", fetched_at=self.fetched_at)]


class BrokenSource(Source):
    def fetch(self):
        raise ConnectionError("boom")


TYPES = {"good": GoodSource, "broken": BrokenSource}


@pytest.fixture
def workspace(tmp_path):
    cfg = tmp_path / "sources.yaml"
    cfg.write_text(
        "sources:\n"
        "  - {name: good-src, type: good, enabled: true}\n"
        "  - {name: flaky-src, type: broken, enabled: true}\n"
        "  - {name: off-src, type: good, enabled: false}\n",
        encoding="utf-8",
    )
    data = tmp_path / "data"
    data.mkdir()
    previous = [
        make("f1", "flaky-src", "Jazz Night", "2026-12-02T19:00:00+05:30"),  # upcoming: kept
        make("f2", "flaky-src", "Old Gig", "2026-11-20T19:00:00+05:30"),  # past: dropped
        make("g0", "good-src", "Gone Event", "2026-12-03T19:00:00+05:30"),  # good source re-fetched: dropped
    ]
    (data / "events.json").write_text(json.dumps([e.to_dict() for e in previous]), encoding="utf-8")
    (data / "meta.json").write_text(
        json.dumps({"sources": {"flaky-src": {"last_success": "2026-11-26T06:00:00+05:30"},
                                "off-src": {"last_success": "2026-10-01T00:00:00+05:30"}}}),
        encoding="utf-8",
    )
    return cfg, data


def test_failed_source_keeps_previous_upcoming_events(workspace):
    cfg, data = workspace
    result = run(config_path=cfg, data_dir=data, now=NOW, fetcher=object(), source_types=TYPES)

    ids = [e.id for e in result.events]
    assert ids == ["g1", "f1"]
    assert result.exit_code == 0

    meta = json.loads((data / "meta.json").read_text(encoding="utf-8"))
    assert meta["total_events"] == 2
    assert meta["generated_at"] == "2026-11-27T12:00:00+05:30"
    flaky = meta["sources"]["flaky-src"]
    assert flaky["status"] == "failed"
    assert flaky["count"] == 1
    assert flaky["last_success"] == "2026-11-26T06:00:00+05:30"
    assert "boom" in flaky["error"]
    assert meta["sources"]["good-src"]["status"] == "ok"
    assert meta["sources"]["off-src"] == {
        "status": "disabled", "count": 0, "last_success": "2026-10-01T00:00:00+05:30", "error": None
    }

    written = json.loads((data / "events.json").read_text(encoding="utf-8"))
    assert list(written[0].keys())[:4] == ["id", "title", "description", "start"]
    assert written[0]["area"] == "Koramangala"
    assert written[0]["category"] == "tech"


def test_fetched_at_kept_for_unchanged_events(workspace):
    cfg, data = workspace
    run(config_path=cfg, data_dir=data, now=NOW, fetcher=object(), source_types=TYPES)
    later = datetime(2026, 11, 27, 18, 0, tzinfo=IST)
    result = run(config_path=cfg, data_dir=data, now=later, fetcher=object(), source_types=TYPES)
    g1 = next(e for e in result.events if e.id == "g1")
    assert g1.fetched_at == "2026-11-27T12:00:00+05:30"


def test_exit_code_nonzero_only_when_all_enabled_fail(tmp_path):
    cfg = tmp_path / "sources.yaml"
    cfg.write_text("sources:\n  - {name: a, type: broken, enabled: true}\n"
                   "  - {name: b, type: good, enabled: false}\n", encoding="utf-8")
    result = run(config_path=cfg, data_dir=tmp_path, now=NOW, fetcher=object(), source_types=TYPES)
    assert result.exit_code == 1


def test_main_returns_exit_code(tmp_path):
    from ingest.pipeline import RunResult

    def fake_run(**kwargs):
        return RunResult([], {"total_events": 0, "sources": {}}, 1)

    assert main(["--data-dir", str(tmp_path)], run_fn=fake_run) == 1
