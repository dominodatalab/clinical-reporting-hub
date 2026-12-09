"""People in the domain model: the signed-in user, the user directory, and
project collaborators. Shared across domains (governance assignees, report
author resolution).
"""

from app.schemas.common import DomainModel


class UserRef(DomainModel):
    """
    A user/assignee reference as surfaced in governance payloads and lookups.

    Attributes:
        id (Optional[str]): The unique identifier of the user.
        name (Optional[str]): The display name of the user.
        userName (Optional[str]): The login username of the user.
        firstName (Optional[str]): The first name of the user.
        lastName (Optional[str]): The last name of the user.
        email (Optional[str]): The email address of the user.
        emailAddress (Optional[str]): An alternate email address field for the user.
        editable (Optional[bool]): Indicates whether the user reference is editable.
        showByDefault (Optional[bool]): Indicates whether the user is shown by default.
    """

    id: str | None = None
    name: str | None = None
    userName: str | None = None
    firstName: str | None = None
    lastName: str | None = None
    email: str | None = None
    emailAddress: str | None = None
    editable: bool | None = None
    showByDefault: bool | None = None


class Member(DomainModel):
    """
    A project collaborator (resolved to a user).

    Attributes:
        id (Optional[str]): The unique identifier of the collaborator.
        userName (Optional[str]): The login username of the collaborator.
        firstName (Optional[str]): The first name of the collaborator.
        lastName (Optional[str]): The last name of the collaborator.
        name (Optional[str]): The display name of the collaborator.
        email (Optional[str]): The email address of the collaborator.
        emailAddress (Optional[str]): An alternate email address field for the collaborator.
    """

    id: str | None = None
    userName: str | None = None
    firstName: str | None = None
    lastName: str | None = None
    name: str | None = None
    email: str | None = None
    emailAddress: str | None = None
