"""Dataset snapshot version lookups (staleness check).

Uses the Dataset RW client. Returns a SnapshotsResponse; failures return an
empty result since the staleness check is non-critical.
"""

from app.clients.datasets_client import datasets_client
from app.schemas.snapshots import SnapshotEntry, SnapshotsResponse


async def list_dataset_snapshots(dataset_id: str, limit: int = 100) -> SnapshotsResponse:
    """
    Lists snapshots for a dataset.

    Args:
        dataset_id (str): The ID of the dataset to fetch snapshots for.
        limit (int): Maximum number of snapshots to return. Default is 100.

    Returns:
        SnapshotsResponse: The dataset's snapshots, or an empty result with an error on failure.
    """
    try:
        snapshots = await datasets_client.list_snapshots(dataset_id, limit)
    except Exception:
        return SnapshotsResponse(data=[], error="dataset snapshot request failed")
    return SnapshotsResponse(data=[SnapshotEntry.model_validate(s.model_dump()) for s in snapshots])
