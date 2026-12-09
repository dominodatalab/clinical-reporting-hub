"""NetApp-volume snapshot lookups (staleness check).

Uses the NetApp ONTAP / remotefs client. Returns a SnapshotsResponse; failures
return an empty result since the staleness check is non-critical.
"""

from app.clients.volumes_client import volumes_client
from app.schemas.snapshots import SnapshotEntry, SnapshotsResponse


async def list_volume_snapshots(volume_id: str, limit: int = 100) -> SnapshotsResponse:
    """
    Lists snapshots for a NetApp volume.

    Args:
        volume_id (str): The ID of the NetApp volume to fetch snapshots for.
        limit (int): Maximum number of snapshots to return. Default is 100.

    Returns:
        SnapshotsResponse: The volume's snapshots, or an empty result with an error on failure.
    """
    try:
        snapshots = await volumes_client.list_snapshots(volume_id, limit)
    except Exception:
        return SnapshotsResponse(data=[], error="volume snapshot request failed")
    return SnapshotsResponse(data=[SnapshotEntry.model_validate(s.model_dump()) for s in snapshots])
