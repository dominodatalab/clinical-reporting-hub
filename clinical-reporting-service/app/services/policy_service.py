"""Policy overview reads (governance)."""

from app.clients.governance_client import governance_client
from app.schemas.common import ListResponse
from app.schemas.governance import PolicyOverview


async def list_policy_overviews(limit: int = 200) -> ListResponse[PolicyOverview]:
    """
    Lists policy overviews used to resolve policy names and stage structures.

    Args:
        limit (int): Maximum number of policy overviews to return. Default is 200.

    Returns:
        ListResponse[PolicyOverview]: A paged list of policy overviews.
    """
    paginated = await governance_client.list_policy_overviews(limit)
    return ListResponse[PolicyOverview].model_validate(paginated.model_dump())
