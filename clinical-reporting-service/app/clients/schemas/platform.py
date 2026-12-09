"""Schemas for the Domino Platform v4 API (/v4).

The internal v4 spec lacks response bodies for several of these endpoints, so
fields reflect what the app consumes; extra="allow" preserves everything else.
"""

from typing import Any

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream platform models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class Person(_Model):
    """
    A project collaborator (/v4/projects/{id}/collaborators?getUsers=true) in the Domino Platform v4 API.

    Attributes:
        id (Optional[str]): The unique identifier of the person.
        userName (Optional[str]): The login username of the person.
        firstName (Optional[str]): The first name of the person.
        lastName (Optional[str]): The last name of the person.
        email (Optional[str]): The email address of the person.
        fullName (Optional[str]): The full display name of the person.
    """

    id: str | None = None
    userName: str | None = None
    firstName: str | None = None
    lastName: str | None = None
    email: str | None = None
    fullName: str | None = None


class HardwareTier(_Model):
    """
    A hardware tier in the Domino Platform v4 API.

    Attributes:
        id (Optional[str]): The unique identifier of the hardware tier.
        name (Optional[str]): The display name of the hardware tier.
    """

    id: str | None = None
    name: str | None = None


class HardwareTierEntry(_Model):
    """
    A hardware tier entry wrapping a hardware tier in the Domino Platform v4 API.

    Attributes:
        hardwareTier (Optional[HardwareTier]): The hardware tier contained in the entry.
    """

    hardwareTier: HardwareTier | None = None


class Environment(_Model):
    """
    A project-usable environment from ``GET /v4/projects/{id}/useableEnvironments`` in the Domino Platform v4 API.

    Attributes:
        id (Optional[str]): The unique identifier of the environment.
        name (Optional[str]): The display name of the environment.
        version (Optional[int]): The revision number of the environment.
        visibility (Optional[str]): The visibility scope of the environment.
        archived (Optional[bool]): Indicates whether the environment is archived.
        isCurated (Optional[bool]): Indicates whether the environment is curated.
    """

    id: str | None = None
    name: str | None = None
    version: int | None = None
    visibility: str | None = None
    archived: bool | None = None
    isCurated: bool | None = None


class UseableEnvironments(_Model):
    """
    Envelope returned by ``GET /v4/projects/{id}/useableEnvironments`` in the Domino Platform v4 API.

    Attributes:
        currentlySelectedEnvironment (Optional[Dict[str, Any]]): The environment currently selected for the project.
        environments (List[Environment]): The environments usable by the project.
    """

    currentlySelectedEnvironment: dict[str, Any] | None = None
    environments: list[Environment] = []


class ProjectTag(_Model):
    """
    A tag applied to a project in the Domino Platform v4 API.

    Attributes:
        id (Optional[str]): The unique identifier of the tag.
        name (Optional[str]): The display name of the tag.
        namespaceLabel (Optional[str]): The namespace label of the tag.
        key (Optional[str]): The key of the tag.
        value (Optional[str]): The value of the tag.
        description (Optional[str]): The description of the tag.
        isApproved (Optional[bool]): Indicates whether the tag is approved.
    """

    id: str | None = None
    name: str | None = None
    namespaceLabel: str | None = None
    key: str | None = None
    value: str | None = None
    description: str | None = None
    isApproved: bool | None = None


class Project(_Model):
    """
    A v4 project from ``GET /v4/projects`` in the Domino Platform v4 API.

    Attributes:
        id (Optional[str]): The unique identifier of the project.
        name (Optional[str]): The name of the project.
        description (Optional[str]): The description of the project.
        visibility (Optional[str]): The visibility scope of the project.
        ownerId (Optional[str]): The unique identifier of the project owner.
        ownerUsername (Optional[str]): The username of the project owner.
        collaboratorIds (List[str]): The identifiers of the project's collaborators.
        collaborators (List[Dict[str, Any]]): The collaborator details for the project.
        tags (Optional[List[ProjectTag]]): The tags applied to the project.
        stageId (Optional[str]): The identifier of the project's current stage.
        stageName (Optional[str]): The name of the project's current stage.
        status (Optional[str]): The status of the project.
        isBlocked (Optional[bool]): Indicates whether the project is blocked.
        stageUpdateTimeInMillis (Optional[int]): The time the stage was last updated, in milliseconds since the epoch.
        statusUpdateTimeInMillis (Optional[int]): The time the status was last updated, in milliseconds since the epoch.
    """

    id: str | None = None
    name: str | None = None
    description: str | None = None
    visibility: str | None = None
    ownerId: str | None = None
    ownerUsername: str | None = None
    collaboratorIds: list[str] = []
    collaborators: list[dict[str, Any]] = []
    tags: list[ProjectTag] | None = None
    stageId: str | None = None
    stageName: str | None = None
    status: str | None = None
    isBlocked: bool | None = None
    stageUpdateTimeInMillis: int | None = None
    statusUpdateTimeInMillis: int | None = None


class WhitelabelGovern(_Model):
    """
    White-label naming overrides for governance terms in the Domino Platform v4 API.

    Attributes:
        bundle (Optional[str]): The white-label term used for a bundle.
        policy (Optional[str]): The white-label term used for a policy.
    """

    bundle: str | None = None
    policy: str | None = None


class WhitelabelConfig(_Model):
    """
    White-label configuration in the Domino Platform v4 API.

    Attributes:
        govern (Optional[WhitelabelGovern]): The governance white-label naming overrides.
    """

    govern: WhitelabelGovern | None = None
