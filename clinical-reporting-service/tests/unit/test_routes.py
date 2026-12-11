"""Route/integration tests driving the API through FastAPI's TestClient.

Each test hits an ``/api/v1/*`` endpoint with the service layer monkeypatched,
so no Domino host is required. They assert that routes serialize their declared
``response_model`` (including pass-through extras), that ``handle_errors`` maps
exceptions to 404/400/500, that request bodies are validated (422), and that the
PDF report route returns a binary ``application/pdf`` response.
"""

import pytest
from app.main import create_app
from app.schemas.common import ListResponse
from app.schemas.governance import (
    Approval,
    Bundle,
    BundleDetail,
    Finding,
    Gate,
    PolicyOverview,
    StageReassignResult,
)
from app.schemas.jobs import LogsResponse
from app.schemas.projects import Project
from app.schemas.snapshots import SnapshotsResponse
from app.schemas.system import TerminologyResponse
from app.schemas.users import Member, UserRef
from app.services import (
    attachment_service,
    bundle_service,
    dataset_service,
    job_service,
    policy_service,
    project_service,
    report_service,
    stage_service,
    system_service,
    user_service,
    volume_service,
)
from fastapi import HTTPException
from fastapi.testclient import TestClient

GOV = "/api/v1/governance"


@pytest.fixture
def client():
    """A TestClient over a freshly built app (no static dir, services mocked per test)."""
    return TestClient(create_app())


@pytest.fixture
def aret():
    """Factory building an async function that returns a fixed value."""

    def _make(value):
        async def _fn(*args, **kwargs):
            return value

        return _fn

    return _make


@pytest.fixture
def araise():
    """Factory building an async function that raises a given exception."""

    def _make(exc):
        async def _fn(*args, **kwargs):
            raise exc

        return _fn

    return _make


# Happy-path shape assertions


def test_list_bundles_returns_list_envelope(client, monkeypatch, aret):
    payload = ListResponse[Bundle](data=[Bundle(id="b1", name="ADSL", state="Active")])
    monkeypatch.setattr(bundle_service, "list_bundles", aret(payload))

    resp = client.get(f"{GOV}/bundles")

    assert resp.status_code == 200
    body = resp.json()
    assert body["data"][0]["id"] == "b1"
    assert body["data"][0]["state"] == "Active"


def test_list_bundles_preserves_extra_fields(client, monkeypatch, aret):
    bundle = Bundle(id="b1")
    bundle.__pydantic_extra__["customField"] = "kept"
    monkeypatch.setattr(bundle_service, "list_bundles", aret(ListResponse[Bundle](data=[bundle])))

    resp = client.get(f"{GOV}/bundles")

    assert resp.status_code == 200
    assert resp.json()["data"][0]["customField"] == "kept"


def test_get_bundle_detail_shape(client, monkeypatch, aret):
    detail = BundleDetail(bundle=Bundle(id="b1"), policy=PolicyOverview(id="p1"))
    monkeypatch.setattr(bundle_service, "get_bundle_detail", aret(detail))

    resp = client.get(f"{GOV}/bundles/b1/detail")

    assert resp.status_code == 200
    body = resp.json()
    assert body["bundle"]["id"] == "b1"
    assert body["policy"]["id"] == "p1"
    assert body["evidenceMap"] == {}


def test_bundle_approvals_findings_gates(client, monkeypatch, aret):
    monkeypatch.setattr(bundle_service, "get_bundle_approvals", aret([Approval(id="ap1", name="Lead")]))
    monkeypatch.setattr(bundle_service, "get_bundle_findings", aret(ListResponse[Finding](data=[Finding(id="f1")])))
    monkeypatch.setattr(bundle_service, "get_bundle_gates", aret([Gate(id="g1", isOpen=True)]))

    assert client.get(f"{GOV}/bundles/b1/approvals").json()[0]["name"] == "Lead"
    assert client.get(f"{GOV}/bundles/b1/findings").json()["data"][0]["id"] == "f1"
    assert client.get(f"{GOV}/bundles/b1/gates").json()[0]["isOpen"] is True


def test_reassign_stage_serializes_debug_alias(client, monkeypatch, aret):
    result = StageReassignResult.model_validate({"verified": True, "_debug": {"trace": "ok"}})
    monkeypatch.setattr(stage_service, "reassign_stage", aret(result))

    resp = client.patch(f"{GOV}/bundles/b1/stages/s1", json={"assignee": {"id": "u2"}})

    assert resp.status_code == 200
    body = resp.json()
    assert body["verified"] is True
    assert body["_debug"] == {"trace": "ok"}


def test_other_domain_routes(client, monkeypatch, aret):
    monkeypatch.setattr(policy_service, "list_policy_overviews", aret(ListResponse(data=[PolicyOverview(id="p1")])))
    monkeypatch.setattr(attachment_service, "list_attachment_overviews", aret(ListResponse(data=[])))
    monkeypatch.setattr(project_service, "list_projects", aret([Project(id="pr1", name="Alpha")]))
    monkeypatch.setattr(project_service, "get_project_collaborators", aret([Member(id="u2", userName="rev")]))
    monkeypatch.setattr(user_service, "get_current_user", aret(UserRef(id="u1", userName="me")))
    monkeypatch.setattr(user_service, "list_users", aret([UserRef(id="u1")]))
    monkeypatch.setattr(system_service, "get_terminology", aret(TerminologyResponse(bundle="Study", policy="SOP")))
    monkeypatch.setattr(dataset_service, "list_dataset_snapshots", aret(SnapshotsResponse(data=[])))
    monkeypatch.setattr(volume_service, "list_volume_snapshots", aret(SnapshotsResponse(data=[])))
    monkeypatch.setattr(job_service, "get_job_logs", aret(LogsResponse(jobId="j1", status="Succeeded", text="done")))

    assert client.get(f"{GOV}/policy-overviews").json()["data"][0]["id"] == "p1"
    assert client.get("/api/v1/projects").json()[0]["name"] == "Alpha"
    assert client.get("/api/v1/projects/pr1/collaborators").json()[0]["userName"] == "rev"
    assert client.get("/api/v1/users/self").json()["userName"] == "me"
    assert client.get("/api/v1/terminology").json()["bundle"] == "Study"
    assert client.get("/api/v1/datasets/ds1/snapshots").json()["data"] == []
    assert client.get("/api/v1/volumes/vol1/snapshots").json()["data"] == []
    assert client.get("/api/v1/jobs/j1/logs").json()["status"] == "Succeeded"


# PDF report


def test_report_route_returns_pdf(client, monkeypatch):
    def _gen(body):
        return b"%PDF-1.4 fake", "status.pdf"

    monkeypatch.setattr(report_service, "generate_status_report", _gen)

    resp = client.post(f"{GOV}/bundles/report", json={"projectName": "Alpha"})

    assert resp.status_code == 200
    assert resp.headers["content-type"] == "application/pdf"
    assert "status.pdf" in resp.headers["content-disposition"]
    assert resp.content.startswith(b"%PDF")


# Error mapping via handle_errors


def test_not_found_maps_to_404(client, monkeypatch, araise):
    monkeypatch.setattr(bundle_service, "get_bundle_detail", araise(FileNotFoundError("no bundle")))
    resp = client.get(f"{GOV}/bundles/missing/detail")
    assert resp.status_code == 404
    assert "no bundle" in resp.json()["detail"]


def test_value_error_maps_to_400(client, monkeypatch, araise):
    monkeypatch.setattr(bundle_service, "get_bundle_detail", araise(ValueError("bad input")))
    resp = client.get(f"{GOV}/bundles/x/detail")
    assert resp.status_code == 400
    assert "bad input" in resp.json()["detail"]


def test_generic_error_maps_to_500(client, monkeypatch, araise):
    monkeypatch.setattr(bundle_service, "list_bundles", araise(RuntimeError("upstream down")))
    resp = client.get(f"{GOV}/bundles")
    assert resp.status_code == 500
    assert "Failed to list bundles" in resp.json()["detail"]


def test_upstream_httpexception_keeps_status_and_gets_prefixed(client, monkeypatch, araise):
    monkeypatch.setattr(
        bundle_service, "list_bundles", araise(HTTPException(status_code=503, detail="DOMINO_USER_HOST not set"))
    )
    resp = client.get(f"{GOV}/bundles")
    assert resp.status_code == 503
    assert resp.json()["detail"] == "Failed to list bundles: DOMINO_USER_HOST not set"


# Request-body validation (422)


def test_create_bundle_requires_name(client):
    resp = client.post(f"{GOV}/bundles", json={})
    assert resp.status_code == 422


def test_submit_evidence_requires_evidence_id(client):
    resp = client.post(f"{GOV}/bundles/b1/evidence", json={"content": {}})
    assert resp.status_code == 422
