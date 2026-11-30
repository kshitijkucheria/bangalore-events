"""Source adapters. Add new types to SOURCE_TYPES."""

from .base import Source
from .ical import ICalSource
from .jsonld import JsonLdSource

SOURCE_TYPES: dict[str, type[Source]] = {
    "ical": ICalSource,
    "jsonld": JsonLdSource,
}

__all__ = ["Source", "SOURCE_TYPES"]
