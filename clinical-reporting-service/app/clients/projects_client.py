"""Typed client for the public Projects API (/api/projects/v1)."""

from pydantic import TypeAdapter

from app.clients.schemas import projects as pr
from app.core import domino_client as domino

_PROJECTS = "/api/projects/v1"

_repository_list = TypeAdapter(list[pr.Repository])


class ProjectsClient:
    """Typed accessor for a project's git repositories."""

    async def list_repositories(self, project_id: str) -> list[pr.Repository]:
        """
        Lists the git repositories for a specific project from the public Projects API.

        Args:
            project_id (str): The id of the project for which to retrieve repositories.

        Returns:
            List[pr.Repository]: A list of git repositories for the specified project.
        """
        data = await domino.get(f"{_PROJECTS}/projects/{project_id}/repositories")
        if isinstance(data, dict):
            data = data.get("repositories", [])
        return _repository_list.validate_python(data)


projects_client = ProjectsClient()
