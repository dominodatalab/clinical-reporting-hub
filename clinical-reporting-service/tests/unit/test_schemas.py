"""Unit tests for the domain schemas: extra-field passthrough, the ``_debug``
alias on StageReassignResult, generic list envelopes, and the fields that were
added to match the real wire contract.
"""

from app.clients.schemas.governance import Paginated, Policy
from app.schemas.common import ListResponse
from app.schemas.governance import (
    Approval,
    AttachmentIdentifier,
    Bundle,
    BundleDetail,
    EvidenceArtifact,
    StageReassignResult,
    UserRef,
)
from fastapi import FastAPI
from fastapi.testclient import TestClient


def test_bundle_preserves_unknown_fields_top_level_and_nested():
    bundle = Bundle.model_validate(
        {
            "id": "b1",
            "name": "Study",
            "UNDECLARED_TOP": 42,
            "stages": [{"stageId": "s1", "assignee": {"id": "u1", "NESTED": "keep"}}],
        }
    )
    dumped = bundle.model_dump()
    assert dumped["UNDECLARED_TOP"] == 42
    assert dumped["stages"][0]["assignee"]["NESTED"] == "keep"


def test_evidence_artifact_declares_required():
    art = EvidenceArtifact.model_validate({"id": "a1", "required": True, "artifactType": "text"})
    assert art.required is True


def test_attachment_identifier_declares_snapshot_creation_time():
    ident = AttachmentIdentifier.model_validate({"filename": "f.sas", "snapshotCreationTime": 1791557492498})
    assert ident.snapshotCreationTime == 1791557492498


def test_stage_reassign_result_debug_alias_round_trip():
    result = StageReassignResult.model_validate(
        {"verified": True, "assignee": {"id": "u1"}, "_debug": {"isUnassign": False}}
    )
    # Populated from the "_debug" alias onto the `debug` field.
    assert result.debug == {"isUnassign": False}
    # And serialized back out under the "_debug" key (FastAPI serializes by alias).
    assert result.model_dump(by_alias=True)["_debug"] == {"isUnassign": False}


def test_list_response_generic_round_trips_envelope_and_extras():
    lr = ListResponse[Bundle].model_validate({"data": [{"id": "b1", "X": 9}], "meta": {"pagination": {"total": 1}}})
    assert lr.data[0].id == "b1"
    assert lr.data[0].model_dump()["X"] == 9
    assert lr.meta == {"pagination": {"total": 1}}


def test_bundle_detail_coerces_evidence_map_values():
    detail = BundleDetail.model_validate(
        {
            "bundle": {"id": "b1"},
            "policy": {"id": "p1"},
            "evidenceMap": {"a1": {"value": 5, "jobId": "j1"}},
        }
    )
    assert detail.evidenceMap["a1"].value == 5
    assert detail.evidenceMap["a1"].jobId == "j1"


def test_response_model_preserves_extras_over_the_wire():
    app = FastAPI()

    @app.get("/bundles", response_model=ListResponse[Bundle])
    async def _bundles():
        return ListResponse[Bundle].model_validate({"data": [{"id": "b1", "UNDECLARED": 7}], "meta": {"m": 1}})

    body = TestClient(app).get("/bundles").json()
    assert body["data"][0]["id"] == "b1"
    assert body["data"][0]["UNDECLARED"] == 7
    assert body["meta"] == {"m": 1}


def test_null_list_fields_coerce_to_empty():
    # Domino sends explicit null for optional arrays; the null-safe base turns
    # them into [] at every depth so consumers always get an iterable.
    policy = Policy.model_validate(
        {"id": "p1", "stages": [{"name": "s", "approvals": [{"id": "a", "approvers": None}]}]}
    )
    assert policy.stages[0].approvals[0].approvers == []

    bundle = Bundle.model_validate({"id": "b1", "stages": None, "attachments": None})
    assert bundle.stages == [] and bundle.attachments == []

    assert Paginated.model_validate({"data": None}).data == []
    assert ListResponse[Bundle].model_validate({"data": None}).data == []


def test_attachment_snapshot_time_accepts_iso_string_or_epoch():
    iso = AttachmentIdentifier.model_validate({"snapshotCreationTime": "2026-10-16T16:28:01.51413Z"})
    epoch = AttachmentIdentifier.model_validate({"snapshotCreationTime": 1700000000000})
    assert iso.snapshotCreationTime == "2026-10-16T16:28:01.51413Z"
    assert epoch.snapshotCreationTime == 1700000000000


def test_approval_updated_by_is_a_user_object():
    approval = Approval.model_validate(
        {"id": "ap1", "updatedBy": {"id": "u9", "userName": "ross_domino"}, "approvers": None}
    )
    assert isinstance(approval.updatedBy, UserRef)
    assert approval.updatedBy.userName == "ross_domino"
    assert approval.approvers == []
