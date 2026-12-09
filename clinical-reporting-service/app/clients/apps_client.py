"""Typed client for the Beta Apps API (/api/apps/beta)."""

from pydantic import TypeAdapter

from app.clients.schemas import apps as a
from app.core import domino_client as domino

_APPS = "/api/apps/beta"

_app_list = TypeAdapter(list[a.App])


class AppsClient:
    """Typed accessor for published apps."""

    async def list_apps(self, limit: int = 200) -> list[a.App]:
        """
        Lists all published apps in the Domino Beta Apps API.

        Args:
            limit (int): Maximum number of apps to return. Default is 200.

        Returns:
            List[a.App]: A list of published apps.
        """
        data = await domino.get(f"{_APPS}/apps", params={"limit": limit})
        if isinstance(data, dict):
            data = data.get("items", [])
        return _app_list.validate_python(data)


apps_client = AppsClient()
