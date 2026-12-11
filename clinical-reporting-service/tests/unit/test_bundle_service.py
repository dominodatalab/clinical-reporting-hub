"""Unit tests for bundle_service: evidence-id selection, consolidated detail,
scripted-check parameter resolution, and the read-through mappers. Downstream
clients are stubbed, so no network or Domino host is needed.
"""

import pytest
from app.clients.governance_client import governance_client
from app.clients.jobs_client import jobs_client
from app.clients.schemas import governance as g
from app.clients.schemas import jobs as cj
from app.schemas.governance import EvidenceSubmission, ScriptedCheckRequest
from app.services import bundle_service
from fastapi import HTTPException


def _policy_with_evidence(evidence_id="e1", artifacts=None):
    stage = {"evidenceSet": [{"id": evidence_id, "artifacts": artifacts or []}], "approvals": []}
    return g.Policy.model_validate({"id": "p1", "stages": [stage]})


def test_first_evidence_id_prefers_evidence_set():
    policy = _policy_with_evidence("ev-set-1")
    assert bundle_service._first_evidence_id(policy) == "ev-set-1"


def test_first_evidence_id_falls_back_to_approvals():
    policy = g.Policy.model_validate(
        {"id": "p1", "stages": [{"evidenceSet": [], "approvals": [{"evidence": {"id": "appr-ev"}}]}]}
    )
    assert bundle_service._first_evidence_id(policy) == "appr-ev"


def test_first_evidence_id_none_when_absent():
    policy = g.Policy.model_validate({"id": "p1", "stages": [{"evidenceSet": [], "approvals": []}]})
    assert bundle_service._first_evidence_id(policy) is None


async def test_get_bundle_detail_builds_evidence_map(monkeypatch, aret):
    monkeypatch.setattr(governance_client, "get_bundle", aret(g.Bundle.model_validate({"id": "b1", "policyId": "p1"})))
    monkeypatch.setattr(governance_client, "get_policy", aret(_policy_with_evidence("e1")))
    computed = g.ComputedPolicy.model_validate(
        {
            "results": [
                {"artifactId": "a1", "artifactContent": {"v": 1}, "createdBy": {"userName": "al"}, "createdAt": "t0"}
            ],
            "drafts": [
                {"artifactId": "a2", "artifactContent": {"jobId": "j9", "jobStatus": "Running", "parameters": {"x": 1}}}
            ],
        }
    )
    monkeypatch.setattr(governance_client, "submit_result_to_policy", aret(computed))

    detail = await bundle_service.get_bundle_detail("b1")

    assert detail.bundle.id == "b1"
    result_val = detail.evidenceMap["a1"]
    assert result_val.value == {"v": 1}
    assert result_val.submittedBy == "al"
    assert result_val.submittedAt == "t0"
    draft_val = detail.evidenceMap["a2"]
    assert draft_val.jobId == "j9"
    assert draft_val.jobStatus == "Running"
    assert draft_val.parameters == {"x": 1}


async def test_get_bundle_detail_requires_policy_id(monkeypatch, aret):
    monkeypatch.setattr(governance_client, "get_bundle", aret(g.Bundle.model_validate({"id": "b1"})))
    with pytest.raises(HTTPException) as exc:
        await bundle_service.get_bundle_detail("b1")
    assert exc.value.status_code == 400


async def test_get_bundle_detail_survives_probe_failure(monkeypatch, aret, araise):
    monkeypatch.setattr(governance_client, "get_bundle", aret(g.Bundle.model_validate({"id": "b1", "policyId": "p1"})))
    monkeypatch.setattr(governance_client, "get_policy", aret(_policy_with_evidence("e1")))
    monkeypatch.setattr(
        governance_client, "submit_result_to_policy", araise(HTTPException(status_code=500, detail="boom"))
    )

    detail = await bundle_service.get_bundle_detail("b1")
    assert detail.evidenceMap == {}


async def test_run_scripted_check_resolves_params_and_command(monkeypatch, aret):
    artifact = {
        "id": "art1",
        "artifactType": "policyScriptedCheck",
        "details": {"command": "run ${p}", "parameters": [{"name": "p", "default": "d"}]},
    }
    monkeypatch.setattr(
        governance_client,
        "get_bundle",
        aret(g.Bundle.model_validate({"id": "b1", "policyId": "p1", "projectId": "proj1"})),
    )
    monkeypatch.setattr(governance_client, "get_policy", aret(_policy_with_evidence("e1", [artifact])))
    monkeypatch.setattr(governance_client, "submit_result_to_policy", aret(g.ComputedPolicy()))
    monkeypatch.setattr(
        jobs_client,
        "start_job",
        aret(cj.Job.model_validate({"id": "job1", "status": {"executionStatus": "Queued"}})),
    )

    req = ScriptedCheckRequest(evidenceId="e1", parameters={"p": "val"})
    result = await bundle_service.run_scripted_check("b1", "art1", req)

    assert result.jobId == "job1"
    assert result.parameters == {"p": "val"}
    assert result.command == "run val"


async def test_run_scripted_check_rejects_non_scripted_artifact(monkeypatch, aret):
    artifact = {"id": "art1", "artifactType": "text", "details": {}}
    monkeypatch.setattr(
        governance_client,
        "get_bundle",
        aret(g.Bundle.model_validate({"id": "b1", "policyId": "p1", "projectId": "proj1"})),
    )
    monkeypatch.setattr(governance_client, "get_policy", aret(_policy_with_evidence("e1", [artifact])))

    with pytest.raises(HTTPException) as exc:
        await bundle_service.run_scripted_check("b1", "art1", ScriptedCheckRequest(evidenceId="e1", parameters={}))
    assert exc.value.status_code == 400


async def test_run_scripted_check_missing_artifact_404(monkeypatch, aret):
    monkeypatch.setattr(
        governance_client,
        "get_bundle",
        aret(g.Bundle.model_validate({"id": "b1", "policyId": "p1", "projectId": "proj1"})),
    )
    monkeypatch.setattr(governance_client, "get_policy", aret(_policy_with_evidence("e1", [])))

    with pytest.raises(HTTPException) as exc:
        await bundle_service.run_scripted_check("b1", "nope", ScriptedCheckRequest(evidenceId="e1", parameters={}))
    assert exc.value.status_code == 404


async def test_submit_evidence_maps_computed_policy(monkeypatch, aret):
    monkeypatch.setattr(governance_client, "get_bundle", aret(g.Bundle.model_validate({"id": "b1", "policyId": "p1"})))
    monkeypatch.setattr(
        governance_client,
        "submit_result_to_policy",
        aret(g.ComputedPolicy.model_validate({"results": [{"artifactId": "a1"}], "drafts": []})),
    )
    out = await bundle_service.submit_evidence("b1", EvidenceSubmission(evidenceId="e1", content={"a1": 1}))
    assert out.results and out.results[0]["artifactId"] == "a1"


async def test_list_bundles_maps_to_envelope(monkeypatch, aret):
    paginated = g.PaginatedBundles.model_validate(
        {"data": [{"id": "b1", "X": 1}], "meta": {"pagination": {"total": 1}}}
    )
    monkeypatch.setattr(governance_client, "list_bundles", aret(paginated))
    out = await bundle_service.list_bundles(200, 0)
    assert out.data[0].id == "b1"
    assert out.data[0].model_dump()["X"] == 1
