"""Typed client for the Domino Platform v4 API (/v4)."""

from pydantic import TypeAdapter

from app.clients.schemas import platform as p
from app.core import domino_client as domino

_V4 = "/v4"

_project_list = TypeAdapter(list[p.Project])
_person_list = TypeAdapter(list[p.Person])
_hardware_tier_list = TypeAdapter(list[p.HardwareTierEntry])


class PlatformClient:
    """Typed accessor for projects, collaborators, hardware tiers, environments."""

    async def list_projects(self, limit: int = 200) -> list[p.Project]:
        """
        Lists all projects in the Domino Platform v4 API.

        Args:
            limit (int): Maximum number of projects to return. Default is 200.

        Returns:
            List[p.Project]: A list of projects.
        """
        data = await domino.get(f"{_V4}/projects", params={"limit": limit})
        return _project_list.validate_python(data)

    async def get_collaborators(self, project_id: str) -> list[p.Person]:
        """
        Gets the collaborators for a specific project from the Domino Platform v4 API.

        Args:
            project_id (str): The id of the project for which to retrieve collaborators.

        Returns:
            List[p.Person]: A list of people collaborating on the specified project.
        """
        data = await domino.get(f"{_V4}/projects/{project_id}/collaborators", params={"getUsers": "true"})
        return _person_list.validate_python(data)

    async def list_hardware_tiers(self, project_id: str) -> list[p.HardwareTierEntry]:
        """
        Lists the hardware tiers available for a specific project from the Domino Platform v4 API.

        Args:
            project_id (str): The id of the project for which to retrieve hardware tiers.

        Returns:
            List[p.HardwareTierEntry]: A list of hardware tier entries for the specified project.
        """
        data = await domino.get(f"{_V4}/projects/{project_id}/hardwareTiers")
        return _hardware_tier_list.validate_python(data)

    async def list_environments(self, project_id: str) -> list[p.Environment]:
        """
        Lists the usable environments for a specific project from the Domino Platform v4 API.

        Args:
            project_id (str): The id of the project for which to retrieve usable environments.

        Returns:
            List[p.Environment]: A list of environments usable by the specified project.
        """
        data = await domino.get(f"{_V4}/projects/{project_id}/useableEnvironments")
        return p.UseableEnvironments.model_validate(data).environments

    async def get_whitelabel_configuration(self) -> p.WhitelabelConfig:
        """
        Gets the whitelabel configuration from the Domino Platform v4 API.

        Returns:
            p.WhitelabelConfig: The whitelabel configuration.
        """
        data = await domino.get(f"{_V4}/admin/whitelabel/configurations")
        return p.WhitelabelConfig.model_validate(data)


platform_client = PlatformClient()
