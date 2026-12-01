"""Stage reassignment with read-back verification.

Per the governance spec (server.UpdateBundleStage), assignment sends
``{"assignee": {"id", "name"}}`` and unassignment omits ``assignee`` entirely
(an empty body). Domino's governance API is eventually consistent, so the write
is confirmed by re-reading the bundle a few times; the result carries a
``verified`` flag (and ``actualAssignee`` on mismatch) that the UI surfaces.
"""

import asyncio
import logging
from typing import Any

from app.clients.governance_client import governance_client
from app.clients.schemas import governance as g
from app.schemas.governance import StageReassignRequest, StageReassignResult

_READBACK_DELAYS = (0.5, 1.5, 3.0)

logger = logging.getLogger("app")


def _find_stage_assignee(stages: list[g.BundleStage], stage_id: str) -> tuple[g.BundleStage | None, str | None]:
    """
    Finds the matching stage and its assignee id for the given stage_id, or (None, None) if not found.

    Args:
        stages (List[g.BundleStage]): The bundle stages to search.
        stage_id (str): The id of the stage to locate.

    Returns:
        Tuple[Optional[g.BundleStage], Optional[str]]: The matching stage and its
            assignee id, or (None, None) if the stage is not present.
    """
    for s in stages or []:
        sid = s.stageId or (s.stage.id if s.stage else None)
        if sid == stage_id:
            return s, (s.assignee.id if s.assignee else None)
    return None, None


async def reassign_stage(bundle_id: str, stage_id: str, req: StageReassignRequest) -> StageReassignResult:
    """
    Assigns or clears a stage owner, then verify the change persisted via read-back.

    Args:
        bundle_id (str): The ID of the bundle whose stage is being reassigned.
        stage_id (str): The id of the stage to assign or clear.
        req (StageReassignRequest): The requested assignee (or empty to unassign).

    Returns:
        StageReassignResult: The patch response augmented with a verification flag and debug details.
    """
    assignee = req.assignee or None
    requested_id = assignee.get("id") if assignee else None
    is_unassign = requested_id is None

    payload: dict[str, Any] = (
        {} if is_unassign else {"assignee": {"id": requested_id, "name": (assignee or {}).get("name")}}
    )
    patch_resp = (await governance_client.update_bundle_stage(bundle_id, stage_id, payload)).model_dump()

    # Read-back verification (Domino is eventually consistent).
    attempts: list[dict[str, Any]] = []
    verified: bool | None = None
    matched: g.BundleStage | None = None
    for attempt_num, delay in enumerate(_READBACK_DELAYS, 1):
        await asyncio.sleep(delay)
        try:
            bundle = await governance_client.get_bundle(bundle_id)
        except Exception as e:
            attempts.append({"attempt": attempt_num, "reason": "read_back_error", "error": str(e)})
            logger.warning(f"Reassign read-back {attempt_num} failed for bundle={bundle_id} stage={stage_id}: {e}")
            continue
        matched, actual_id = _find_stage_assignee(bundle.stages, stage_id)
        if matched is None:
            attempts.append({"attempt": attempt_num, "reason": "stage_not_found"})
            continue
        attempts.append({"attempt": attempt_num, "actualId": actual_id})
        if (not actual_id and not requested_id) or actual_id == requested_id:
            verified = True
            break
        verified = False

    if verified is None and attempts and all(a.get("reason") == "read_back_error" for a in attempts):
        logger.warning(f"Reassign verification indeterminate for bundle={bundle_id} stage={stage_id}")
    elif verified is not True:
        verified = False
        if matched is not None:
            patch_resp["actualAssignee"] = matched.assignee.model_dump() if matched.assignee else None
        logger.warning(
            f"Reassign verification mismatch for bundle={bundle_id} stage={stage_id}: requested={requested_id}"
        )

    patch_resp["verified"] = verified
    patch_resp["_debug"] = {"isUnassign": is_unassign, "requestedId": requested_id, "attempts": attempts}
    return StageReassignResult.model_validate(patch_resp)
