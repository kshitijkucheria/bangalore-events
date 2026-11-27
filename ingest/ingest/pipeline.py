"""The ingest run: fetch every enabled source, normalize, filter, dedupe, write JSON."""

from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from typing import Any, Callable

import yaml

from .dedupe import dedupe
from .http import DEFAULT_USER_AGENT, PoliteFetcher
from .models import Event
from .normalize import in_window, is_bangalore, iso, normalize_event, now_ist
from .sources import SOURCE_TYPES, Source

log = logging.getLogger(__name__)

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_CONFIG = REPO_ROOT / "ingest" / "sources.yaml"
DEFAULT_DATA_DIR = REPO_ROOT / "data"


@dataclass
class RunResult:
    events: list[Event]
    meta: dict[str, Any]
    exit_code: int


def load_config(path: Path) -> dict[str, Any]:
    with open(path, encoding="utf-8") as f:
        cfg = yaml.safe_load(f) or {}
    names = [s["name"] for s in cfg.get("sources", [])]
    dupes = {n for n in names if names.count(n) > 1}
    if dupes:
        raise ValueError(f"duplicate source names in {path}: {sorted(dupes)}")
    return cfg


def _read_json(path: Path, default: Any) -> Any:
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return default
    except (json.JSONDecodeError, OSError) as exc:
        log.warning("could not read %s (%s); ignoring it", path, exc)
        return default


def _write_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, indent=2, ensure_ascii=False) + "\n"
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(text)


def user_agent(cfg: dict[str, Any]) -> str:
    ua = cfg.get("user_agent") or DEFAULT_USER_AGENT
    repo = os.environ.get("GITHUB_REPOSITORY")  # set in GitHub Actions
    if repo:
        ua = f"{ua} +https://github.com/{repo}"
    return ua


def _process(raw: list[Event], source: Source, now: datetime) -> list[Event]:
    out = []
    for ev in raw:
        normalize_event(ev)
        if not in_window(ev, now):
            continue
        if not is_bangalore(ev, source.bangalore_specific):
            continue
        out.append(ev)
    return out


def run(
    config_path: Path = DEFAULT_CONFIG,
    data_dir: Path = DEFAULT_DATA_DIR,
    now: datetime | None = None,
    fetcher: PoliteFetcher | None = None,
    source_types: dict[str, type[Source]] | None = None,
    write: bool = True,
) -> RunResult:
    now = now or now_ist()
    stamp = iso(now)
    cfg = load_config(config_path)
    types = source_types or SOURCE_TYPES

    events_path = data_dir / "events.json"
    meta_path = data_dir / "meta.json"
    previous = [Event.from_dict(d) for d in _read_json(events_path, [])]
    prev_meta = _read_json(meta_path, {}).get("sources", {})

    own_fetcher = fetcher is None
    fetcher = fetcher or PoliteFetcher(user_agent=user_agent(cfg))

    collected: list[Event] = []
    sources_meta: dict[str, Any] = {}
    enabled = failed = 0

    try:
        for sc in cfg.get("sources", []):
            name = sc["name"]
            prev_info = prev_meta.get(name, {})
            if not sc.get("enabled", False):
                sources_meta[name] = {
                    "status": "disabled",
                    "count": 0,
                    "last_success": prev_info.get("last_success"),
                    "error": None,
                }
                continue

            enabled += 1
            try:
                cls = types[sc["type"]]
                source = cls(sc, fetcher, stamp)
                events = _process(source.fetch(), source, now)
            except Exception as exc:  # one source must never break the run
                failed += 1
                log.exception("source %s failed", name)
                kept = [e for e in previous if e.source == name and in_window(e, now)]
                for e in kept:
                    e.also_on = []
                collected.extend(kept)
                sources_meta[name] = {
                    "status": "failed",
                    "count": len(kept),
                    "last_success": prev_info.get("last_success"),
                    "error": f"{type(exc).__name__}: {exc}"[:300],
                }
                log.warning("%s: kept %d events from the previous run", name, len(kept))
            else:
                collected.extend(events)
                sources_meta[name] = {
                    "status": "ok",
                    "count": len(events),
                    "last_success": stamp,
                    "error": None,
                }
                log.info("%s: %d events", name, len(events))
    finally:
        if own_fetcher:
            fetcher.close()

    merged = dedupe(collected)

    # Keep fetched_at stable for unchanged events so git diffs only show real changes.
    prev_by_id = {e.id: e for e in previous}
    for ev in merged:
        old = prev_by_id.get(ev.id)
        if old and old.content_key() == ev.content_key():
            ev.fetched_at = old.fetched_at

    merged.sort(key=lambda e: (e.start_dt, e.title.lower(), e.id))

    meta = {
        "generated_at": stamp,
        "total_events": len(merged),
        "sources": dict(sorted(sources_meta.items())),
    }

    if write:
        _write_json(events_path, [e.to_dict() for e in merged])
        _write_json(meta_path, meta)

    exit_code = 1 if enabled and failed == enabled else 0
    if not enabled:
        log.warning("no sources are enabled in %s", config_path)
    return RunResult(merged, meta, exit_code)


def main(argv: list[str] | None = None, run_fn: Callable[..., RunResult] = run) -> int:
    import argparse

    parser = argparse.ArgumentParser(prog="python -m ingest", description=__doc__)
    parser.add_argument("--config", type=Path, default=DEFAULT_CONFIG)
    parser.add_argument("--data-dir", type=Path, default=DEFAULT_DATA_DIR)
    parser.add_argument("--dry-run", action="store_true", help="fetch and report, but don't write files")
    parser.add_argument("-v", "--verbose", action="store_true")
    args = parser.parse_args(argv)

    logging.basicConfig(
        level=logging.DEBUG if args.verbose else logging.INFO,
        format="%(levelname)s %(name)s: %(message)s",
    )
    result = run_fn(config_path=args.config, data_dir=args.data_dir, write=not args.dry_run)
    for name, info in result.meta["sources"].items():
        log.info("%-24s %-8s %4d  %s", name, info["status"], info["count"], info["error"] or "")
    log.info("total: %d events", result.meta["total_events"])
    if result.exit_code:
        log.error("every enabled source failed")
    return result.exit_code
