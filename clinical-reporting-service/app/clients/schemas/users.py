"""Schemas for the Domino Users API (/api/users/v1)."""

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream users models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class User(_Model):
    """
    A user in the Domino Users API.

    Attributes:
        id (Optional[str]): The unique identifier of the user.
        userName (Optional[str]): The login username of the user.
        firstName (Optional[str]): The first name of the user.
        lastName (Optional[str]): The last name of the user.
        email (Optional[str]): The email address of the user.
        fullName (Optional[str]): The full display name of the user.
    """

    id: str | None = None
    userName: str | None = None
    firstName: str | None = None
    lastName: str | None = None
    email: str | None = None
    fullName: str | None = None
