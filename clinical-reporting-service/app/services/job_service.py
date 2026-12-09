"""Job log retrieval via the public Jobs API."""

from fastapi import HTTPException

from app.clients.jobs_client import jobs_client
from app.schemas.jobs import LogsResponse


async def get_job_logs(job_id: str, limit: int = 2000) -> LogsResponse:
    """
    Lists the log lines plus the job's executionStatus.

    Args:
        job_id (str): The ID of the job to fetch logs for.
        limit (int): Maximum number of log lines to return. Default is 2000.

    Returns:
        LogsResponse: The joined log text, the job's executionStatus, and line count.
    """
    try:
        logs = await jobs_client.get_job_logs(job_id, limit)
    except HTTPException as e:
        return LogsResponse(jobId=job_id, status="unavailable", text="", error=str(e.detail)[:300])

    lines = [item.log for item in logs.logContent if item.log is not None]

    status = None
    try:
        job = await jobs_client.get_job(job_id)
        status = job.status.executionStatus if job.status else None
    except Exception:
        pass

    return LogsResponse(jobId=job_id, status=status, text="\n".join(lines), lineCount=len(lines))
