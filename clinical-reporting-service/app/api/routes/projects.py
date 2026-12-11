"""Project endpoints."""

from fastapi import APIRouter

from app.api.error_handler import handle_errors
from app.schemas.projects import GitInfo, Project
from app.schemas.users import Member
from app.services import project_service

router = APIRouter()


@router.get("", response_model=list[Project])
@handle_errors(detail_prefix="Failed to list projects")
async def list_projects(limit: int = 200):
    """Lists all projects.

    Args:
        limit (int, optional): The maximum number of projects to return. Defaults to 200

    Returns:
        List[Project]: A list of Project objects visible to the caller.
    """
    return await project_service.list_projects(limit)


@router.get("/{project_id}/collaborators", response_model=list[Member])
@handle_errors(detail_prefix="Failed to list collaborators")
async def get_project_collaborators(project_id: str):
    """Lists all collaborators for a given project.

    Args:
        project_id (str): The ID of the project to fetch collaborators for.

    Returns:
        List[Member]: A list of Member objects representing the collaborators.
    """
    return await project_service.get_project_collaborators(project_id)


@router.get("/{project_id}/git-info", response_model=GitInfo)
@handle_errors(detail_prefix="Failed to get project git info")
async def get_project_git_info(project_id: str):
    """Fetches Git information for a specific project.

    Args:
        project_id (str): The ID of the project to fetch Git information for.

    Returns:
        GitInfo: A response model containing the Git information of the project.
    """
    return await project_service.get_project_git_info(project_id)
