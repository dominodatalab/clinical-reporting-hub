"""Domino governance endpoints."""

from fastapi import APIRouter, Response

from app.api.error_handler import handle_errors
from app.schemas.common import ListResponse
from app.schemas.governance import (
    Approval,
    Attachment,
    Bundle,
    BundleDetail,
    CreateBundleRequest,
    EvidenceSubmission,
    EvidenceSubmissionResult,
    Finding,
    Gate,
    PolicyOverview,
    ScriptedCheckRequest,
    ScriptedCheckResult,
    StageReassignRequest,
    StageReassignResult,
    TransitionRequest,
)
from app.schemas.report import ReportRequest
from app.services import attachment_service, bundle_service, policy_service, report_service, stage_service

router = APIRouter()


# Policies


@router.get("/policy-overviews", response_model=ListResponse[PolicyOverview])
@handle_errors(detail_prefix="Failed to list policy overviews")
async def list_policy_overviews(limit: int = 200):
    """Lists all policy overviews across bundles, including the latest evidence values and gate status.

    Args:
        limit: Maximum number of policy overviews to return (default 200).

    Returns:
        A ListResponse containing PolicyOverview objects.
    """
    return await policy_service.list_policy_overviews(limit)


# Attachments


@router.get("/attachment-overviews", response_model=ListResponse[Attachment])
@handle_errors(detail_prefix="Failed to list attachment overviews")
async def list_attachment_overviews(limit: int = 200):
    """Lists all attachment overviews across bundles, including the latest evidence values and gate status.

    Args:
        limit: Maximum number of attachment overviews to return (default 200).

    Returns:
        A ListResponse containing Attachment objects.
    """
    return await attachment_service.list_attachment_overviews(limit)


# Bundles


@router.get("/bundles", response_model=ListResponse[Bundle])
@handle_errors(detail_prefix="Failed to list bundles")
async def list_bundles(limit: int = 200, offset: int = 0):
    """Lists all bundles.

    Args:
        limit: Maximum number of bundles to return (default 200).
        offset: Number of bundles to skip before starting to collect the result set (default 0).

    Returns:
        A ListResponse containing Bundle objects.
    """
    return await bundle_service.list_bundles(limit, offset)


@router.post("/bundles", response_model=Bundle)
@handle_errors(detail_prefix="Failed to create bundle")
async def create_bundle(body: CreateBundleRequest):
    """Create a new bundle with the specified parameters.

    Args:
        body: A CreateBundleRequest object containing the details of the bundle to be created.

    Returns:
        The created Bundle object.
    """
    return await bundle_service.create_bundle(body)


@router.post("/bundles/report")
@handle_errors(detail_prefix="PDF generation failed")
def generate_status_report(body: ReportRequest):
    """Render a PDF status report from data already loaded in the frontend."""
    pdf_bytes, filename = report_service.generate_status_report(body)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/bundles/{bundle_id}/approvals", response_model=list[Approval])
@handle_errors(detail_prefix="Failed to list approvals")
async def get_bundle_approvals(bundle_id: str):
    """Approvals configured on a bundle."""
    return await bundle_service.get_bundle_approvals(bundle_id)


@router.get("/bundles/{bundle_id}/findings", response_model=ListResponse[Finding])
@handle_errors(detail_prefix="Failed to list findings")
async def get_bundle_findings(bundle_id: str, limit: int = 200):
    """Findings recorded against a bundle."""
    return await bundle_service.get_bundle_findings(bundle_id, limit)


@router.get("/bundles/{bundle_id}/gates", response_model=list[Gate])
@handle_errors(detail_prefix="Failed to list gates")
async def get_bundle_gates(bundle_id: str):
    """Policy gates for a bundle."""
    return await bundle_service.get_bundle_gates(bundle_id)


@router.get("/bundles/{bundle_id}/detail", response_model=BundleDetail)
@handle_errors(detail_prefix="Failed to load bundle detail")
async def get_bundle_detail(bundle_id: str):
    """Merged bundle + policy + evidence payload for the Evidence view."""
    return await bundle_service.get_bundle_detail(bundle_id)


@router.post("/bundles/{bundle_id}/evidence", response_model=EvidenceSubmissionResult)
@handle_errors(detail_prefix="Failed to submit evidence")
async def submit_bundle_evidence(bundle_id: str, body: EvidenceSubmission):
    """Submit evidence values for one evidence set."""
    return await bundle_service.submit_evidence(bundle_id, body)


@router.post("/bundles/{bundle_id}/scripted-check/{artifact_id}", response_model=ScriptedCheckResult)
@handle_errors(detail_prefix="Failed to run scripted check")
async def run_scripted_check(bundle_id: str, artifact_id: str, body: ScriptedCheckRequest):
    """Start a Domino job for a policyScriptedCheck and record it as evidence."""
    return await bundle_service.run_scripted_check(bundle_id, artifact_id, body)


@router.post("/bundles/{bundle_id}/transition", response_model=Bundle)
@handle_errors(detail_prefix="Failed to transition bundle")
async def transition_bundle(bundle_id: str, body: TransitionRequest):
    """Advance the bundle to a different stage or change its overall state."""
    return await bundle_service.transition_bundle(bundle_id, body)


@router.patch("/bundles/{bundle_id}/stages/{stage_id}", response_model=StageReassignResult)
@handle_errors(detail_prefix="Failed to reassign stage")
async def reassign_stage(bundle_id: str, stage_id: str, body: StageReassignRequest):
    """Reassign (or clear) a stage owner, verifying the change persisted."""
    return await stage_service.reassign_stage(bundle_id, stage_id, body)
