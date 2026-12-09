"""
Bundle logic: consolidated detail, evidence submission, scripted checks, and stage/state transitions.
Calls the typed downstream clients and maps their models into the Hub's own domain schemas.
"""

import logging
from typing import Any

from fastapi import HTTPException

from app.clients.governance_client import governance_client
from app.clients.jobs_client import jobs_client
from app.clients.platform_client import platform_client
from app.clients.schemas import governance as g
from app.clients.schemas import jobs as cj
from app.schemas.common import ListResponse
from app.schemas.governance import (
    Approval,
    Bundle,
    BundleDetail,
    CreateBundleRequest,
    EvidenceSubmission,
    EvidenceSubmissionResult,
    Finding,
    Gate,
    ScriptedCheckRequest,
    ScriptedCheckResult,
    TransitionRequest,
)

logger = logging.getLogger("app")


def _first_evidence_id(policy: g.Policy) -> str | None:
    """
    Returns the first evidenceId found in the policy's evidence sets or approvals, or None if none exist.

    Args:
        policy (g.Policy): The policy object to search for evidence IDs.

    Returns:
        Optional[str]: The first evidenceId found, or None if no evidence IDs are present.
    """
    for stage in policy.stages:
        for ev_set in stage.evidenceSet:
            if ev_set.id:
                return ev_set.id
    for stage in policy.stages:
        for approval in stage.approvals:
            if approval.evidence and approval.evidence.id:
                return approval.evidence.id
    return None


async def get_bundle_detail(bundle_id: str) -> BundleDetail:
    """
    Fetches a bundle and its policy, then compute the current evidence values via submit-result-to-policy.

    Args:
        bundle_id (str): The ID of the bundle to retrieve.

    Returns:
        BundleDetail: An object containing the bundle, its policy, and a map of evidence values
    """
    bundle = await governance_client.get_bundle(bundle_id)
    if not bundle.policyId:
        raise HTTPException(status_code=400, detail="Bundle has no policyId")

    policy = await governance_client.get_policy(bundle.policyId)
    evidence_id = _first_evidence_id(policy)

    evidence_map: dict[str, Any] = {}
    if evidence_id:
        computed: g.ComputedPolicy | None = None
        try:
            computed = await governance_client.submit_result_to_policy(
                g.SubmitResultBody(bundleId=bundle_id, policyId=bundle.policyId, evidenceId=evidence_id, content={})
            )
        except HTTPException as e:
            detail = e.detail[:200] if isinstance(e.detail, str) else e.detail
            logger.warning(f"submit-result-to-policy probe failed for bundle {bundle_id}: {detail}")

        if computed:
            for r in computed.results:
                if not r.artifactId:
                    continue
                evidence_map[r.artifactId] = {
                    "value": r.artifactContent,
                    "submittedBy": (r.createdBy or {}).get("userName"),
                    "submittedAt": r.createdAt,
                }
            for d in computed.drafts:
                if not d.artifactId:
                    continue
                content = d.artifactContent or {}
                evidence_map[d.artifactId] = {
                    "value": content,
                    "jobId": content.get("jobId") if isinstance(content, dict) else None,
                    "jobStatus": content.get("jobStatus") if isinstance(content, dict) else None,
                    "parameters": content.get("parameters") if isinstance(content, dict) else None,
                }

    return BundleDetail.model_validate(
        {"bundle": bundle.model_dump(), "policy": policy.model_dump(), "evidenceMap": evidence_map}
    )


async def submit_evidence(bundle_id: str, req: EvidenceSubmission) -> EvidenceSubmissionResult:
    """
    Submits evidence values for one evidence set via submit-result-to-policy.

    Args:
        bundle_id (str): The ID of the bundle to submit evidence for.
        req (EvidenceSubmission): The evidence set ID and content to submit.

    Returns:
        EvidenceSubmissionResult: The computed policy result after submission.
    """
    bundle = await governance_client.get_bundle(bundle_id)
    if not bundle.policyId:
        raise HTTPException(status_code=400, detail="Bundle has no policyId")

    computed = await governance_client.submit_result_to_policy(
        g.SubmitResultBody(bundleId=bundle_id, policyId=bundle.policyId, evidenceId=req.evidenceId, content=req.content)
    )
    return EvidenceSubmissionResult.model_validate(computed.model_dump())


async def _find_hw_tier_id(name: str | None, project_id: str | None) -> str | None:
    """
    Resolves a hardware tier name to its id via the platform client.

    Args:
        name (Optional[str]): The hardware tier name (or id) to resolve.
        project_id (Optional[str]): The project whose hardware tiers to search.

    Returns:
        Optional[str]: The matching hardware tier id, or None if not found.
    """
    if not name or not project_id:
        return None
    try:
        tiers = await platform_client.list_hardware_tiers(project_id)
        for t in tiers:
            ht = t.hardwareTier
            if ht and ((ht.name or "").lower() == name.lower() or ht.id == name):
                return ht.id
    except Exception as e:
        logger.warning(f"hw tier lookup failed for '{name}': {e}")
    return None


async def _find_environment_id(name: str | None, project_id: str | None) -> str | None:
    """
    Resolves an environment name to its id via the platform client.

    Args:
        name (Optional[str]): The environment name (or id) to resolve.
        project_id (Optional[str]): The project whose environments to search.

    Returns:
        Optional[str]: The matching environment id, or None if not found.
    """
    if not name or not project_id:
        return None
    try:
        envs = await platform_client.list_environments(project_id)
        for e in envs:
            if (e.name or "").lower() == name.lower() or e.id == name:
                return e.id
    except Exception as e:
        logger.warning(f"environment lookup failed for '{name}': {e}")
    return None


def _find_scripted_check_artifact(policy: g.Policy, artifact_id: str) -> g.EvidenceArtifact | None:
    """
    Fetches an evidence artifact by id across the policy's evidence sets.

    Args:
        policy (g.Policy): The policy to search.
        artifact_id (str): The id of the artifact to find.

    Returns:
        Optional[g.EvidenceArtifact]: The matching artifact, or None if not found.
    """
    for stage in policy.stages:
        for es in stage.evidenceSet:
            for a in es.artifacts:
                if a.id == artifact_id:
                    return a
    return None


async def run_scripted_check(bundle_id: str, artifact_id: str, req: ScriptedCheckRequest) -> ScriptedCheckResult:
    """
    Looks up a policyScriptedCheck artifact, start a Domino job, and write the
    jobId back as an evidence draft so the Evidence tab shows it on refresh.

    Args:
        bundle_id (str): The ID of the bundle the check belongs to.
        artifact_id (str): The id of the scripted-check artifact to run.
        req (ScriptedCheckRequest): The evidence set ID and runtime parameters.

    Returns:
        ScriptedCheckResult: The started job's id, resolved parameters, command, and job payload.
    """
    bundle = await governance_client.get_bundle(bundle_id)
    policy_id = bundle.policyId
    project_id = bundle.projectId
    if not (policy_id and project_id):
        raise HTTPException(status_code=400, detail="Bundle missing policyId or projectId")

    policy = await governance_client.get_policy(policy_id)
    artifact = _find_scripted_check_artifact(policy, artifact_id)
    if not artifact:
        raise HTTPException(status_code=404, detail=f"Artifact {artifact_id} not in policy")
    if artifact.artifactType != "policyScriptedCheck":
        raise HTTPException(status_code=400, detail="Artifact is not a scripted check")

    details = artifact.details or {}
    command = details.get("command")
    if not command:
        raise HTTPException(status_code=400, detail="Scripted check has no command")

    declared_params = details.get("parameters") or []
    resolved: dict[str, Any] = {}
    for p in declared_params:
        pname = p.get("name")
        if not pname:
            continue
        if pname in req.parameters:
            resolved[pname] = req.parameters[pname]
        elif p.get("default") is not None:
            resolved[pname] = p.get("default")
    final_command = command
    for k, v in resolved.items():
        final_command = final_command.replace("${" + k + "}", str(v))

    env_id = details.get("environmentId") or await _find_environment_id(details.get("environment"), project_id)
    hw_id = details.get("hardwareTierId") or await _find_hw_tier_id(details.get("hardwareTier"), project_id)

    try:
        job = await jobs_client.start_job(
            cj.StartJobBody(projectId=project_id, runCommand=final_command, environmentId=env_id, hardwareTier=hw_id)
        )
    except HTTPException as e:
        logger.error(f"Job start failed for scripted check {artifact_id}: {e.detail}")
        raise

    job_id = job.id
    job_status = (job.status.executionStatus if job.status else None) or "Queued"

    try:
        await governance_client.submit_result_to_policy(
            g.SubmitResultBody(
                bundleId=bundle_id,
                policyId=policy_id,
                evidenceId=req.evidenceId,
                content={artifact_id: {"jobId": job_id, "jobStatus": job_status, "parameters": resolved}},
            )
        )
    except HTTPException as e:
        logger.warning(f"Saving jobId to evidence failed (job still started): {e.detail}")

    return ScriptedCheckResult(jobId=job_id, parameters=resolved, command=final_command, job=job.model_dump())


async def transition_bundle(bundle_id: str, req: TransitionRequest) -> Bundle:
    """
    Advances the bundle to a different stage or change its overall state.

    Args:
        bundle_id (str): The ID of the bundle to transition.
        req (TransitionRequest): The target stage and/or state.

    Returns:
        Bundle: The updated bundle.
    """
    if not req.stage and not req.state:
        raise HTTPException(status_code=400, detail="stage or state is required")
    updated = await governance_client.update_bundle(bundle_id, g.UpdateBundleBody(stage=req.stage, state=req.state))
    return Bundle.model_validate(updated.model_dump())


async def list_bundles(limit: int = 200, offset: int = 0) -> ListResponse[Bundle]:
    """
    Lists all governance bundles.

    Args:
        limit (int): Maximum number of bundles to return. Default is 200.
        offset (int): Number of bundles to skip. Default is 0.

    Returns:
        ListResponse[Bundle]: A paged list of bundles.
    """
    paginated = await governance_client.list_bundles(limit, offset)
    return ListResponse[Bundle].model_validate(paginated.model_dump())


async def get_bundle_approvals(bundle_id: str) -> list[Approval]:
    """
    Lists the approvals for a bundle.

    Args:
        bundle_id (str): The ID of the bundle.

    Returns:
        List[Approval]: The approvals configured on the bundle.
    """
    approvals = await governance_client.get_bundle_approvals(bundle_id)
    return [Approval.model_validate(a.model_dump()) for a in approvals]


async def get_bundle_findings(bundle_id: str, limit: int = 200) -> ListResponse[Finding]:
    """
    Lists the findings for a bundle.

    Args:
        bundle_id (str): The ID of the bundle.
        limit (int): Maximum number of findings to return. Default is 200.

    Returns:
        ListResponse[Finding]: A paged list of findings.
    """
    paginated = await governance_client.get_bundle_findings(bundle_id, limit)
    return ListResponse[Finding].model_validate(paginated.model_dump())


async def get_bundle_gates(bundle_id: str) -> list[Gate]:
    """
    Lists the gates for a bundle.

    Args:
        bundle_id (str): The ID of the bundle.

    Returns:
        List[Gate]: The policy gates for the bundle.
    """
    gates = await governance_client.get_bundle_gates(bundle_id)
    return [Gate.model_validate(g_.model_dump()) for g_ in gates]


async def create_bundle(req: CreateBundleRequest) -> Bundle:
    """
    Creates a new bundle.

    Args:
        req (CreateBundleRequest): The name, policy, and project for the new bundle.

    Returns:
        Bundle: The created bundle.
    """
    created = await governance_client.create_bundle(
        g.CreateBundleBody.model_validate(req.model_dump(exclude_none=True))
    )
    return Bundle.model_validate(created.model_dump())
