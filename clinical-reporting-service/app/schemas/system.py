"""System domain model: whitelabel terminology and Data Explorer URL discovery."""

from app.schemas.common import DomainModel


class TerminologyResponse(DomainModel):
    """
    Whitelabeled Bundle/Policy terms (falls back to defaults).

    Attributes:
        bundle (str): The whitelabeled term for "Bundle".
        policy (str): The whitelabeled term for "Policy".
    """

    bundle: str = "Bundle"
    policy: str = "Policy"


class DataExplorerUrlResponse(DomainModel):
    """
    Discovered Data Explorer app URL (or null).

    Attributes:
        url (Optional[str]): The discovered Data Explorer app URL, or None if not found.
    """

    url: str | None = None
