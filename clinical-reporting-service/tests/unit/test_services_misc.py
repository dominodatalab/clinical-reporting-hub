"""Unit tests for the remaining services: project git-info parsing, job logs,
dataset/volume snapshots, system terminology + Data Explorer discovery, users,
policy and attachment reads. All downstream clients are stubbed.
"""

from app.clients.schemas import apps as ca
from app.clients.schemas import datasets as cd
from app.clients.schemas import governance as g
from app.clients.schemas import jobs as cj
from app.clients.schemas import platform as p
from app.clients.schemas import projects as cpr
from app.clients.schemas import users as cu
from app.clients.schemas import volumes as cv
from fastapi import HTTPException


# ── project_service.get_project_git_info ──────────────────────────────
async def test_git_info_parses_github_ssh(monkeypatch, aret):
    from app.clients.projects_client import projects_client
    from app.services import project_service

    repo = cpr.Repository.model_validate(
        {"serviceProvider": "github", "uri": "git@github.com:acme/repo.git", "defaultRef": {"value": "main"}}
    )
    monkeypatch.setattr(projects_client, "list_repositories", aret([repo]))
    info = await project_service.get_project_git_info("proj1")
    assert info.provider == "github"
    assert info.host == "github.com"
    assert info.owner == "acme"
    assert info.repo == "repo"
    assert info.defaultRef == "main"


async def test_git_info_infers_provider_from_host(monkeypatch, aret):
    from app.clients.projects_client import projects_client
    from app.services import project_service

    repo = cpr.Repository.model_validate({"uri": "https://gitlab.com/grp/proj.git"})
    monkeypatch.setattr(projects_client, "list_repositories", aret([repo]))
    info = await project_service.get_project_git_info("proj1")
    assert info.provider == "gitlab"
    assert info.owner == "grp"
    assert info.repo == "proj"


async def test_git_info_empty_when_no_repos(monkeypatch, aret):
    from app.clients.projects_client import projects_client
    from app.services import project_service

    monkeypatch.setattr(projects_client, "list_repositories", aret([]))
    info = await project_service.get_project_git_info("proj1")
    assert info.provider is None and info.repo is None


async def test_git_info_reports_error_on_http_failure(monkeypatch, araise):
    from app.clients.projects_client import projects_client
    from app.services import project_service

    monkeypatch.setattr(projects_client, "list_repositories", araise(HTTPException(status_code=403, detail="nope")))
    info = await project_service.get_project_git_info("proj1")
    assert info.provider is None
    assert info.error and "nope" in info.error


# ── job_service.get_job_logs ──────────────────────────────────────────
async def test_job_logs_joins_lines_and_status(monkeypatch, aret):
    from app.clients.jobs_client import jobs_client
    from app.services import job_service

    monkeypatch.setattr(
        jobs_client, "get_job_logs", aret(cj.JobLogs.model_validate({"logContent": [{"log": "a"}, {"log": "b"}]}))
    )
    monkeypatch.setattr(
        jobs_client, "get_job", aret(cj.Job.model_validate({"status": {"executionStatus": "Succeeded"}}))
    )

    out = await job_service.get_job_logs("job1")
    assert out.text == "a\nb"
    assert out.status == "Succeeded"
    assert out.lineCount == 2


async def test_job_logs_unavailable_on_failure(monkeypatch, araise):
    from app.clients.jobs_client import jobs_client
    from app.services import job_service

    monkeypatch.setattr(jobs_client, "get_job_logs", araise(HTTPException(status_code=500, detail="down")))
    out = await job_service.get_job_logs("job1")
    assert out.status == "unavailable"
    assert out.text == ""
    assert out.error and "down" in out.error


# ── dataset / volume snapshots ────────────────────────────────────────
async def test_dataset_snapshots_mapped(monkeypatch, aret):
    from app.clients.datasets_client import datasets_client
    from app.services import dataset_service

    monkeypatch.setattr(
        datasets_client,
        "list_snapshots",
        aret([cd.Snapshot.model_validate({"id": "s1", "createdAt": "2026-01-01", "X": 9})]),
    )
    out = await dataset_service.list_dataset_snapshots("d1")
    assert out.data[0].id == "s1"
    assert out.data[0].model_dump()["X"] == 9
    assert out.error is None


async def test_dataset_snapshots_soft_error(monkeypatch, araise):
    from app.clients.datasets_client import datasets_client
    from app.services import dataset_service

    monkeypatch.setattr(datasets_client, "list_snapshots", araise(RuntimeError("boom")))
    out = await dataset_service.list_dataset_snapshots("d1")
    assert out.data == []
    assert out.error


async def test_volume_snapshots_mapped(monkeypatch, aret):
    from app.clients.volumes_client import volumes_client
    from app.services import volume_service

    monkeypatch.setattr(
        volumes_client,
        "list_snapshots",
        aret([cv.VolumeSnapshot.model_validate({"id": "v1", "createdAt": "2026-01-02"})]),
    )
    out = await volume_service.list_volume_snapshots("vol1")
    assert out.data[0].id == "v1"


# ── system_service ────────────────────────────────────────────────────
async def test_terminology_from_whitelabel(monkeypatch, aret):
    from app.clients.platform_client import platform_client
    from app.services import system_service

    monkeypatch.setenv("DOMINO_USER_HOST", "https://x")
    monkeypatch.setattr(
        platform_client,
        "get_whitelabel_configuration",
        aret(p.WhitelabelConfig.model_validate({"govern": {"bundle": "Study", "policy": "SOP"}})),
    )
    out = await system_service.get_terminology()
    assert out.bundle == "Study"
    assert out.policy == "SOP"


async def test_terminology_defaults_without_host(monkeypatch):
    from app.services import system_service

    monkeypatch.delenv("DOMINO_USER_HOST", raising=False)
    out = await system_service.get_terminology()
    assert out.bundle == "Bundle"
    assert out.policy == "Policy"


async def test_data_explorer_url_override(monkeypatch):
    from app.services import system_service

    monkeypatch.setenv("DATA_EXPLORER_URL", "https://explorer.example/app/")
    system_service._data_explorer_cache.update({"url": None, "probed": False})
    out = await system_service.get_data_explorer_url()
    assert out.url == "https://explorer.example/app/"


async def test_data_explorer_url_discovery_vanity(monkeypatch, aret):
    from app.clients.apps_client import apps_client
    from app.services import system_service

    monkeypatch.delenv("DATA_EXPLORER_URL", raising=False)
    monkeypatch.setenv("DOMINO_USER_HOST", "https://host.example")
    system_service._data_explorer_cache.update({"url": None, "probed": False})
    monkeypatch.setattr(
        apps_client, "list_apps", aret([ca.App.model_validate({"name": "Data Explorer", "vanityUrl": "de"})])
    )

    out = await system_service.get_data_explorer_url()
    assert out.url == "https://host.example/apps/de/"


# ── users / policy / attachment read-throughs ─────────────────────────
async def test_list_users_maps_to_userref(monkeypatch, aret):
    from app.clients.users_client import users_client
    from app.services import user_service

    monkeypatch.setattr(users_client, "list_users", aret([cu.User.model_validate({"id": "u1", "userName": "al"})]))
    out = await user_service.list_users()
    assert out[0].id == "u1" and out[0].userName == "al"


async def test_current_user_maps_to_userref(monkeypatch, aret):
    from app.clients.users_client import users_client
    from app.services import user_service

    monkeypatch.setattr(users_client, "get_current_user", aret(cu.User.model_validate({"id": "u1", "userName": "al"})))
    out = await user_service.get_current_user()
    assert out.id == "u1"


async def test_policy_overviews_mapped(monkeypatch, aret):
    from app.clients.governance_client import governance_client
    from app.services import policy_service

    paginated = g.PaginatedPolicyOverviews.model_validate({"data": [{"id": "p1", "name": "Pol"}], "meta": {}})
    monkeypatch.setattr(governance_client, "list_policy_overviews", aret(paginated))
    out = await policy_service.list_policy_overviews()
    assert out.data[0].id == "p1"


async def test_attachment_overviews_mapped(monkeypatch, aret):
    from app.clients.governance_client import governance_client
    from app.services import attachment_service

    paginated = g.PaginatedAttachmentOverviews.model_validate(
        {"data": [{"id": "att1", "identifier": {"filename": "f"}}], "meta": {}}
    )
    monkeypatch.setattr(governance_client, "list_attachment_overviews", aret(paginated))
    out = await attachment_service.list_attachment_overviews()
    assert out.data[0].id == "att1"
