"""Source interface."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any

from ..http import PoliteFetcher
from ..models import Event


class Source(ABC):
    """One configured entry in sources.yaml.

    Subclasses implement fetch(), returning events with times already in IST.
    Area/category tagging and filtering happen afterwards in the pipeline."""

    def __init__(self, config: dict[str, Any], fetcher: PoliteFetcher, fetched_at: str) -> None:
        self.config = config
        self.name: str = config["name"]
        self.bangalore_specific: bool = bool(config.get("bangalore_specific", False))
        self.fetcher = fetcher
        self.fetched_at = fetched_at

    @abstractmethod
    def fetch(self) -> list[Event]: ...
