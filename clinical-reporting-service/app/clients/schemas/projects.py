"""Schemas for the public Projects API (/api/projects/v1) — git repositories."""

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream projects models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class GitRef(_Model):
    """
    A git reference on a repository in the Domino Projects API.

    Attributes:
        refType (Optional[str]): The type of the git reference (e.g. branch, tag, commit).
        value (Optional[str]): The value of the git reference.
    """

    refType: str | None = None
    value: str | None = None


class Repository(_Model):
    """
    A git repository in the Domino Projects API.

    Attributes:
        id (Optional[str]): The unique identifier of the repository.
        name (Optional[str]): The name of the repository.
        uri (Optional[str]): The URI of the repository.
        serviceProvider (Optional[str]): The git service provider hosting the repository.
        defaultRef (Optional[GitRef]): The default git reference for the repository.
    """

    id: str | None = None
    name: str | None = None
    uri: str | None = None
    serviceProvider: str | None = None
    defaultRef: GitRef | None = None
