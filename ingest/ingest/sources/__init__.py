"""Source adapters. Add new types to SOURCE_TYPES."""

from .base import Source
from .ical import ICalSource

SOURCE_TYPES: dict[str, type[Source]] = {
    "ical": ICalSource,
}

__all__ = ["Source", "SOURCE_TYPES"]
