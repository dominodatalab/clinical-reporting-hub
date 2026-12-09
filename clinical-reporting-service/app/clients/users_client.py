"""Typed client for the Domino Users API (/api/users/v1)."""

from pydantic import TypeAdapter

from app.clients.schemas import users as u
from app.core import domino_client as domino

_USERS = "/api/users/v1"

_user_list = TypeAdapter(list[u.User])


class UsersClient:
    """Typed accessor for the current user and user directory."""

    async def get_current_user(self) -> u.User:
        """
        Gets the currently authenticated user from the Domino Users API.

        Returns:
            u.User: The current user.
        """
        data = await domino.get(f"{_USERS}/self")
        if isinstance(data, dict) and "user" in data:
            data = data["user"]
        return u.User.model_validate(data)

    async def list_users(self, limit: int = 1000) -> list[u.User]:
        """
        Lists all users in the Domino Users API.

        Args:
            limit (int): Maximum number of users to return. Default is 1000.

        Returns:
            List[u.User]: A list of users.
        """
        data = await domino.get(f"{_USERS}/users", params={"limit": limit})
        if isinstance(data, dict):
            data = data.get("users", [])
        return _user_list.validate_python(data)


users_client = UsersClient()
