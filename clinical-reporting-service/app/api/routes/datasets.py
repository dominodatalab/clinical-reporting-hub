"""Dataset endpoints"""

from fastapi import APIRouter

from app.api.error_handler import handle_errors
from app.schemas.snapshots import SnapshotsResponse
from app.services import dataset_service

router = APIRouter()


@router.get("/{dataset_id}/snapshots", response_model=SnapshotsResponse)
@handle_errors(detail_prefix="Failed to list dataset snapshots")
async def list_dataset_snapshots(dataset_id: str, limit: int = 100):
    """Lists all snapshots for a given dataset.

    Args:
        dataset_id (str): The ID of the dataset to fetch snapshots for.
        limit (int, optional): The maximum number of snapshots to return. Defaults to 100.

    Returns:
        SnapshotsResponse: A response model containing the list of dataset snapshots.
    """
    return await dataset_service.list_dataset_snapshots(dataset_id, limit)
