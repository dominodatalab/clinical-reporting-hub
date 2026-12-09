"""Job endpoints."""

from fastapi import APIRouter

from app.api.error_handler import handle_errors
from app.schemas.jobs import LogsResponse
from app.services import job_service

router = APIRouter()


@router.get("/{job_id}/logs", response_model=LogsResponse)
@handle_errors(detail_prefix="Failed to fetch job logs")
async def get_job_logs(job_id: str, limit: int = 2000):
    """Fetches logs for a specific job.

    Args:
        job_id (str): The ID of the job to fetch logs for.
        limit (int, optional): The maximum number of log entries to return. Defaults to 2000.

    Returns:
        LogsResponse: A response model containing the job logs.
    """
    return await job_service.get_job_logs(job_id, limit)
