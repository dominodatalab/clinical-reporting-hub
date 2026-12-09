"""Project git-provider info for building source deep links."""

import logging
import re

from fastapi import HTTPException

from app.clients.platform_client import platform_client
from app.clients.projects_client import projects_client
from app.schemas.projects import GitInfo, Project
from app.schemas.users import Member

logger = logging.getLogger("app")


async def get_project_git_info(project_id: str) -> GitInfo:
    """
    Parses the project's primary git repo into provider/owner/repo/host/ref.

    Args:
        project_id (str): The ID of the project whose git info to retrieve.

    Returns:
        GitInfo: The parsed git provider, host, owner, repo, uri, and default ref.
    """
    try:
        repos = await projects_client.list_repositories(project_id)
    except HTTPException as e:
        return GitInfo(error=str(e.detail)[:200])

    if not repos:
        return GitInfo()

    repo = repos[0]
    provider = (repo.serviceProvider or "").lower() or None
    uri = repo.uri or ""

    host, owner, repo_name = None, None, None
    m = re.search(
        r"(?:^|@|//)([^/:@\s]+)[:/]([^/\s]+)/([^\s]+?)(?:\.git)?/?$",
        uri,
    )
    if m:
        host = m.group(1)
        owner = m.group(2)
        repo_name = m.group(3)

    inferred = None
    if host:
        h = host.lower()
        if "github" in h:
            inferred = "github"
        elif "gitlab" in h:
            inferred = "gitlab"
        elif "bitbucket" in h:
            inferred = "bitbucket"
        elif "dev.azure.com" in h or "visualstudio.com" in h:
            inferred = "azuredevops"
    if not provider and inferred:
        provider = inferred

    default_ref = repo.defaultRef.value if repo.defaultRef else None

    return GitInfo(
        provider=provider,
        host=host,
        owner=owner,
        repo=repo_name,
        uri=uri,
        defaultRef=default_ref,
    )


async def list_projects(limit: int = 200) -> list[Project]:
    """
    Lists projects visible to the caller.

    Args:
        limit (int): Maximum number of projects to return. Default is 200.

    Returns:
        List[Project]: The projects visible to the caller.
    """
    projects = await platform_client.list_projects(limit)
    return [Project.model_validate(p.model_dump()) for p in projects]


async def get_project_collaborators(project_id: str) -> list[Member]:
    """
    Lists collaborators on a project.

    Args:
        project_id (str): The ID of the project whose collaborators to retrieve.

    Returns:
        List[Member]: The collaborators on the project.
    """
    people = await platform_client.get_collaborators(project_id)
    return [Member.model_validate(p.model_dump()) for p in people]
