"""Snapshot domain model: dataset / volume snapshot lists used for staleness."""

from app.schemas.common import DomainModel


class SnapshotEntry(DomainModel):
    """
    A single dataset or volume snapshot entry.

    Attributes:
        id (Optional[str]): The unique identifier of the snapshot.
        createdAt (Optional[str]): The creation timestamp of the snapshot.
    """

    id: str | None = None
    createdAt: str | None = None


class SnapshotsResponse(DomainModel):
    """
    Snapshot list envelope ``{data: [...]}`` with an optional soft error.

    Attributes:
        data (List[SnapshotEntry]): The list of snapshot entries.
        error (Optional[str]): A soft error message if the snapshots could not be fetched.
    """

    data: list[SnapshotEntry] = []
    error: str | None = None
