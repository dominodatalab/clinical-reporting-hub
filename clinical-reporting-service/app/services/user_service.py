"""User lookups via the public Users API."""

from app.clients.users_client import users_client
from app.schemas.users import UserRef

# The public users list paginates (default 10); fetch a generous page so
# assignee resolution sees the whole roster.
_USERS_LIMIT = 1000


async def get_current_user() -> UserRef:
    """
    Fetches the authenticated user.

    Returns:
        UserRef: The authenticated user.
    """
    user = await users_client.get_current_user()
    return UserRef.model_validate(user.model_dump())


async def list_users() -> list[UserRef]:
    """
    Lists all users.

    Returns:
        List[UserRef]: All users.
    """
    users = await users_client.list_users(_USERS_LIMIT)
    return [UserRef.model_validate(u.model_dump()) for u in users]
