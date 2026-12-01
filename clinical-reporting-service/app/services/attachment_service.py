"""Attachment overview reads (governance)."""

from app.clients.governance_client import governance_client
from app.schemas.common import ListResponse
from app.schemas.governance import Attachment


async def list_attachment_overviews(limit: int = 200) -> ListResponse[Attachment]:
    """
    Lists attachment overviews across bundles.

    Args:
        limit (int): Maximum number of attachment overviews to return. Default is 200.

    Returns:
        ListResponse[Attachment]: A paged list of attachment overviews.
    """
    paginated = await governance_client.list_attachment_overviews(limit)
    return ListResponse[Attachment].model_validate(paginated.model_dump())
