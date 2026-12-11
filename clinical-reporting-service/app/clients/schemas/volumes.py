"""Schemas for the NetApp ONTAP / remotefs API (/remotefs/v1)."""

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream volumes models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class VolumeSnapshot(_Model):
    """
    A volume snapshot in the Domino NetApp ONTAP / remotefs API.

    Attributes:
        id (Optional[str]): The unique identifier of the volume snapshot.
        volumeId (Optional[str]): The identifier of the volume the snapshot belongs to.
        createdAt (Optional[str]): The creation timestamp of the snapshot.
        version (Optional[int]): The version number of the snapshot.
        status (Optional[str]): The status of the snapshot.
    """

    id: str | None = None
    volumeId: str | None = None
    createdAt: str | None = None
    version: int | None = None
    status: str | None = None
