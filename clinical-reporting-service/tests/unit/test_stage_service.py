"""Unit tests for stage_service: stage lookup and the reassignment read-back
verification (assign, unassign, and mismatch). Read-back delays are zeroed so the
test runs instantly.
"""

import pytest
from app.clients.governance_client import governance_client
from app.clients.schemas import governance as g
from app.schemas.governance import StageReassignRequest
from app.services import stage_service


@pytest.fixture(autouse=True)
def _no_sleep(monkeypatch):
    monkeypatch.setattr(stage_service, "_READBACK_DELAYS", (0,))


def test_find_stage_assignee_found():
    stages = [g.BundleStage.model_validate({"stageId": "s1", "assignee": {"id": "u1"}})]
    stage, assignee_id = stage_service._find_stage_assignee(stages, "s1")
    assert stage is not None and assignee_id == "u1"


def test_find_stage_assignee_missing():
    stages = [g.BundleStage.model_validate({"stageId": "s1"})]
    assert stage_service._find_stage_assignee(stages, "other") == (None, None)


async def test_reassign_stage_verified(monkeypatch, aret):
    monkeypatch.setattr(governance_client, "update_bundle_stage", aret(g.BundleStage.model_validate({"stageId": "s1"})))
    readback = g.Bundle.model_validate(
        {"id": "b1", "stages": [{"stageId": "s1", "assignee": {"id": "u1", "name": "Al"}}]}
    )
    monkeypatch.setattr(governance_client, "get_bundle", aret(readback))

    result = await stage_service.reassign_stage("b1", "s1", StageReassignRequest(assignee={"id": "u1", "name": "Al"}))

    assert result.verified is True
    assert result.debug["isUnassign"] is False


async def test_reassign_stage_unassign_verified(monkeypatch, aret):
    monkeypatch.setattr(governance_client, "update_bundle_stage", aret(g.BundleStage.model_validate({"stageId": "s1"})))
    readback = g.Bundle.model_validate({"id": "b1", "stages": [{"stageId": "s1"}]})
    monkeypatch.setattr(governance_client, "get_bundle", aret(readback))

    result = await stage_service.reassign_stage("b1", "s1", StageReassignRequest(assignee=None))

    assert result.verified is True
    assert result.debug["isUnassign"] is True


async def test_reassign_stage_mismatch_reports_actual(monkeypatch, aret):
    monkeypatch.setattr(governance_client, "update_bundle_stage", aret(g.BundleStage.model_validate({"stageId": "s1"})))
    readback = g.Bundle.model_validate({"id": "b1", "stages": [{"stageId": "s1", "assignee": {"id": "someone-else"}}]})
    monkeypatch.setattr(governance_client, "get_bundle", aret(readback))

    result = await stage_service.reassign_stage("b1", "s1", StageReassignRequest(assignee={"id": "u1", "name": "Al"}))

    assert result.verified is False
    assert result.actualAssignee is not None and result.actualAssignee.id == "someone-else"
