"""Schemas for the public Dataset RW API (/api/datasetrw/v1)."""

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream datasets models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class Snapshot(_Model):
    """
    A dataset snapshot in the Domino Dataset RW API.

    Attributes:
        id (Optional[str]): The unique identifier of the snapshot.
        datasetId (Optional[str]): The identifier of the dataset the snapshot belongs to.
        createdAt (Optional[str]): The creation timestamp of the snapshot.
        status (Optional[str]): The status of the snapshot.
    """

    id: str | None = None
    datasetId: str | None = None
    createdAt: str | None = None
    status: str | None = None
