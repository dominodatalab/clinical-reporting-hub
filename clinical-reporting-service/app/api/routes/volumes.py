"""NetApp volume endpoints"""

from fastapi import APIRouter

from app.api.error_handler import handle_errors
from app.schemas.snapshots import SnapshotsResponse
from app.services import volume_service

router = APIRouter()


@router.get("/{volume_id}/snapshots", response_model=SnapshotsResponse)
@handle_errors(detail_prefix="Failed to list volume snapshots")
async def list_volume_snapshots(volume_id: str, limit: int = 100):
    """Lists all snapshots for a given NetApp volume.

    Args:
        volume_id (str): The ID of the volume to fetch snapshots for.
        limit (int, optional): The maximum number of snapshots to return. Defaults to 100.

    Returns:
        SnapshotsResponse: A response model containing the list of volume snapshots.
    """
    return await volume_service.list_volume_snapshots(volume_id, limit)
