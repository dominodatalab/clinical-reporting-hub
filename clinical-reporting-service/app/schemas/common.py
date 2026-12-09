"""Shared building blocks for the Clinical Reporting Hub domain model.

These are the Hub's own request/response types — distinct from the downstream
Domino API shapes in ``app.clients.schemas``. Services map downstream models
into these before returning them, so the Hub's API contract is independent of
any single Domino endpoint's shape. ``extra="allow"`` keeps fields that the
frontend may rely on but the models don't declare explicitly.
"""

from typing import Any

from app.core.schema_base import NullSafeModel


class DomainModel(NullSafeModel):
    """Base for all domain models: unknown fields pass through untouched."""


class ListResponse[T](NullSafeModel):
    """
    Generic list envelope ``{data: [...], meta?}`` returned by collection reads.

    Attributes:
        data (List[T]): The collection of items returned by the read.
        meta (Optional[Any]): Optional metadata about the collection, such as paging info.
    """

    data: list[T] = []
    meta: Any | None = None
