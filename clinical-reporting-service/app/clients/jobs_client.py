"""Typed client for the Domino Jobs API (/api/jobs/v1 + /api/jobs/beta)."""

from app.clients.schemas import jobs as j
from app.core import domino_client as domino

_V1 = "/api/jobs/v1"
_BETA = "/api/jobs/beta"


class JobsClient:
    """Typed accessor for starting jobs and reading job status/logs."""

    async def start_job(self, body: j.StartJobBody) -> j.Job:
        """
        Starts a new job in the Domino Jobs API.

        Args:
            body (j.StartJobBody): The details of the job to start.

        Returns:
            j.Job: The started job.
        """
        data = await domino.post(f"{_V1}/jobs", json_body=body.model_dump(exclude_none=True))
        if isinstance(data, dict) and "job" in data:
            data = data["job"]
        return j.Job.model_validate(data)

    async def get_job(self, job_id: str) -> j.Job:
        """
        Gets a specific job by its id from the Domino Jobs API.

        Args:
            job_id (str): The id of the job to retrieve.

        Returns:
            j.Job: The requested job.
        """
        data = await domino.get(f"{_BETA}/jobs/{job_id}")
        if isinstance(data, dict) and "job" in data:
            data = data["job"]
        return j.Job.model_validate(data)

    async def get_job_logs(self, job_id: str, limit: int = 1000) -> j.JobLogs:
        """
        Gets the logs for a specific job from the Domino Jobs API.

        Args:
            job_id (str): The id of the job for which to retrieve logs.
            limit (int): Maximum number of log entries to return. Default is 1000.

        Returns:
            j.JobLogs: The logs for the specified job.
        """
        data = await domino.get(f"{_BETA}/jobs/{job_id}/logs", params={"limit": limit})
        if isinstance(data, dict) and "logs" in data:
            data = data["logs"]
        return j.JobLogs.model_validate(data)


jobs_client = JobsClient()
