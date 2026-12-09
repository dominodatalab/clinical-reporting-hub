"""Project domain model: projects, collaborators, and parsed git provider info."""

from typing import Any

from app.schemas.common import DomainModel


class Project(DomainModel):
    """
    A Domino project in the Hub's domain model.

    Attributes:
        id (Optional[str]): The unique identifier of the project.
        name (Optional[str]): The name of the project.
        ownerId (Optional[str]): The unique identifier of the project's owner.
        ownerUsername (Optional[str]): The username of the project's owner.
        tags (Optional[Union[Dict[str, Any], List[Any]]]): The tags associated with the project.
    """

    id: str | None = None
    name: str | None = None
    ownerId: str | None = None
    ownerUsername: str | None = None
    tags: dict[str, Any] | list[Any] | None = None


class GitInfo(DomainModel):
    """
    Parsed git provider info for building source deep links.

    Attributes:
        provider (Optional[str]): The git provider (e.g. GitHub, GitLab).
        host (Optional[str]): The host of the git provider.
        owner (Optional[str]): The owner of the repository.
        repo (Optional[str]): The name of the repository.
        uri (Optional[str]): The URI of the repository.
        defaultRef (Optional[str]): The default ref (branch or tag) of the repository.
        error (Optional[str]): An error message if the git info could not be parsed.
    """

    provider: str | None = None
    host: str | None = None
    owner: str | None = None
    repo: str | None = None
    uri: str | None = None
    defaultRef: str | None = None
    error: str | None = None
