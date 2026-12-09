"""Schemas for the Beta Apps API (/api/apps/beta)."""

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream apps models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


class App(_Model):
    """
    An app in the Domino Beta Apps API.

    Attributes:
        id (Optional[str]): The unique identifier of the app.
        name (Optional[str]): The name of the app.
        vanityUrl (Optional[str]): The vanity URL of the app.
        url (Optional[str]): The URL of the app.
        configurationType (Optional[str]): The configuration type of the app.
    """

    id: str | None = None
    name: str | None = None
    vanityUrl: str | None = None
    url: str | None = None
    configurationType: str | None = None
