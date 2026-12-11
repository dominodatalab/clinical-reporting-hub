"""Schemas for the Domino Jobs API (/api/jobs/v1 + /api/jobs/beta)."""

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream jobs models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class JobStatus(_Model):
    """
    The status of a job in the Domino Jobs API.

    Attributes:
        executionStatus (Optional[str]): The current execution status of the job.
        isCompleted (Optional[bool]): Indicates whether the job has completed.
        isArchived (Optional[bool]): Indicates whether the job is archived.
        isScheduled (Optional[bool]): Indicates whether the job is scheduled.
    """

    executionStatus: str | None = None
    isCompleted: bool | None = None
    isArchived: bool | None = None
    isScheduled: bool | None = None


class Job(_Model):
    """
    A job in the Domino Jobs API.

    Attributes:
        id (Optional[str]): The unique identifier of the job.
        status (Optional[JobStatus]): The status of the job.
        runCommand (Optional[str]): The command the job runs.
        title (Optional[str]): The title of the job.
    """

    id: str | None = None
    status: JobStatus | None = None
    runCommand: str | None = None
    title: str | None = None


class LogContent(_Model):
    """
    A single log line emitted by a job in the Domino Jobs API.

    Attributes:
        log (Optional[str]): The text of the log line.
        logType (Optional[str]): The type of the log line.
        timestamp (Optional[str]): The timestamp of the log line.
    """

    log: str | None = None
    logType: str | None = None
    timestamp: str | None = None


class JobLogs(_Model):
    """
    The logs for a job in the Domino Jobs API.

    Attributes:
        logContent (List[LogContent]): The log lines emitted by the job.
        isComplete (Optional[bool]): Indicates whether the logs are complete.
        problem (Optional[str]): A description of any problem encountered retrieving the logs.
        helpLink (Optional[str]): A link to help documentation related to the logs.
    """

    logContent: list[LogContent] = []
    isComplete: bool | None = None
    problem: str | None = None
    helpLink: str | None = None


class StartJobBody(_Model):
    """
    Request body to start a job in the Domino Jobs API.

    Attributes:
        projectId (str): The project to run the job in.
        runCommand (str): The command the job should run.
        environmentId (Optional[str]): The environment to run the job in.
        hardwareTier (Optional[str]): The hardware tier to run the job on.
        title (Optional[str]): The title to give the job.
    """

    projectId: str
    runCommand: str
    environmentId: str | None = None
    hardwareTier: str | None = None
    title: str | None = None
