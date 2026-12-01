"""Job domain model: the log/status payload the Hub returns for a Domino job."""

from app.schemas.common import DomainModel


class LogsResponse(DomainModel):
    """
    Joined log text plus the job's execution status, for polling the UI.

    Attributes:
        jobId (Optional[str]): The unique identifier of the job.
        status (Optional[str]): The execution status of the job.
        text (str): The joined log text of the job.
        lineCount (Optional[int]): The number of log lines returned.
        error (Optional[str]): An error message if the logs could not be fetched.
    """

    jobId: str | None = None
    status: str | None = None
    text: str = ""
    lineCount: int | None = None
    error: str | None = None
