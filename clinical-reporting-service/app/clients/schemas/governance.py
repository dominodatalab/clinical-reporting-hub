"""Schemas for the Domino Governance API (/api/governance/v1).

Modeled from governance_openapi_spec.json. All models use ``extra="allow"`` so
unknown upstream fields pass through untouched; declared fields document what the
app relies on. Enum-typed upstream fields are modeled as plain strings.
"""

from typing import Any

from pydantic import ConfigDict

from app.core.schema_base import NullSafeModel


class _Model(NullSafeModel):
    """Base for downstream governance models: unknown upstream fields pass through."""

    model_config = ConfigDict(extra="allow")


# Shared


class Pagination(_Model):
    """
    Pagination metadata for a governance list response.

    Attributes:
        offset (Optional[int]): The index of the first item in the page.
        limit (Optional[int]): The maximum number of items in the page.
        total (Optional[int]): The total number of items available.
    """

    offset: int | None = None
    limit: int | None = None
    total: int | None = None


class Meta(_Model):
    """
    Metadata envelope accompanying a governance list response.

    Attributes:
        pagination (Optional[Pagination]): The pagination metadata for the response.
        search (Optional[str]): The search term applied to the response, if any.
    """

    pagination: Pagination | None = None
    search: str | None = None


class Paginated[T](NullSafeModel):
    """
    Generic governance list envelope: ``{data: [...], meta: {...}}``.

    Attributes:
        data (List[T]): The list of items in the response.
        meta (Optional[Meta]): The metadata accompanying the response.
    """

    data: list[T] = []
    meta: Meta | None = None


class Assignee(_Model):
    """
    A user reference on a bundle stage or finding in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the user.
        name (Optional[str]): The display name of the user.
    """

    id: str | None = None
    name: str | None = None


class Approver(_Model):
    """
    An approver configured on a policy stage approval in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the approver.
        name (Optional[str]): The display name of the approver.
        editable (Optional[bool]): Indicates whether the approver can be edited.
        showByDefault (Optional[bool]): Indicates whether the approver is shown by default.
    """

    id: str | None = None
    name: str | None = None
    editable: bool | None = None
    showByDefault: bool | None = None


# Policies


class EvidenceArtifact(_Model):
    """
    An evidence artifact within an evidence set in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the evidence artifact.
        artifactType (Optional[str]): The type of the evidence artifact.
        required (Optional[bool]): Indicates whether the evidence artifact is required.
        details (Optional[Dict[str, Any]]): Additional details associated with the evidence artifact.
    """

    id: str | None = None
    artifactType: str | None = None
    required: bool | None = None
    details: dict[str, Any] | None = None


class Evidence(_Model):
    """
    An evidence set within a policy stage in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the evidence set.
        name (Optional[str]): The name of the evidence set.
        policyId (Optional[str]): The policy ID associated with the evidence set.
        artifacts (List[EvidenceArtifact]): The evidence artifacts in the evidence set.
    """

    id: str | None = None
    name: str | None = None
    policyId: str | None = None
    artifacts: list[EvidenceArtifact] = []


class StageApproval(_Model):
    """
    An approval requirement on a policy stage in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the stage approval.
        name (Optional[str]): The name of the stage approval.
        required (Optional[bool]): Indicates whether the approval is required.
        evidence (Optional[Evidence]): The evidence set backing the approval.
        approvers (Optional[List[Approver]]): The approvers configured for the approval.
    """

    id: str | None = None
    name: str | None = None
    required: bool | None = None
    evidence: Evidence | None = None
    approvers: list[Approver] | None = None


class Stage(_Model):
    """
    A stage in a policy definition in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the stage.
        name (Optional[str]): The name of the stage.
        evidenceSet (List[Evidence]): The evidence sets required by the stage.
        approvals (List[StageApproval]): The approvals required by the stage.
    """

    id: str | None = None
    name: str | None = None
    evidenceSet: list[Evidence] = []
    approvals: list[StageApproval] = []


class Policy(_Model):
    """
    A policy definition in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the policy.
        name (Optional[str]): The name of the policy.
        status (Optional[str]): The status of the policy.
        description (Optional[str]): The description of the policy.
        stages (List[Stage]): The stages that make up the policy.
    """

    id: str | None = None
    name: str | None = None
    status: str | None = None
    description: str | None = None
    stages: list[Stage] = []


class PolicyOverview(_Model):
    """
    A summary of a policy in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the policy.
        name (Optional[str]): The name of the policy.
        status (Optional[str]): The status of the policy.
        description (Optional[str]): The description of the policy.
        archived (Optional[bool]): Indicates whether the policy is archived.
        updatedAt (Optional[str]): The last updated timestamp of the policy.
    """

    id: str | None = None
    name: str | None = None
    status: str | None = None
    description: str | None = None
    archived: bool | None = None
    updatedAt: str | None = None


# Bundles


class BundleStage(_Model):
    """
    A stage of a bundle in the Domino Governance API.

    Attributes:
        stageId (Optional[str]): The unique identifier of the stage.
        stage (Optional[Stage]): The policy stage definition for this bundle stage.
        assignee (Optional[Assignee]): The user assigned to the stage.
        assignedAt (Optional[str]): The timestamp when the stage was assigned.
        bundleId (Optional[str]): The bundle ID associated with the stage.
    """

    stageId: str | None = None
    stage: Stage | None = None
    assignee: Assignee | None = None
    assignedAt: str | None = None
    bundleId: str | None = None


class Gate(_Model):
    """
    A policy gate on a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the gate.
        name (Optional[str]): The name of the gate.
        bundleId (Optional[str]): The bundle ID associated with the gate.
        isOpen (Optional[bool]): Indicates whether the gate is open.
        reason (Optional[str]): The reason for the gate's status.
        policyGateId (Optional[str]): The identifier of the policy gate definition.
    """

    id: str | None = None
    name: str | None = None
    bundleId: str | None = None
    isOpen: bool | None = None
    reason: str | None = None
    policyGateId: str | None = None


class Attachment(_Model):
    """
    An attachment on a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the attachment.
        type (Optional[str]): The type of the attachment.
        identifier (Optional[Dict[str, Any]]): The identifier details of the attachment.
        createdAt (Optional[str]): The creation timestamp of the attachment.
        createdBy (Optional[Dict[str, Any]]): The user who created the attachment.
    """

    id: str | None = None
    type: str | None = None
    identifier: dict[str, Any] | None = None
    createdAt: str | None = None
    createdBy: dict[str, Any] | None = None


class Bundle(_Model):
    """
    A bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the bundle.
        name (Optional[str]): The name of the bundle.
        state (Optional[str]): The state of the bundle.
        projectId (Optional[str]): The project ID associated with the bundle.
        projectName (Optional[str]): The project name associated with the bundle.
        projectOwner (Optional[str]): The owner of the project associated with the bundle.
        policyId (Optional[str]): The policy ID associated with the bundle.
        policyName (Optional[str]): The policy name associated with the bundle.
        stage (Optional[str]): The current stage of the bundle.
        stages (List[BundleStage]): The stages of the bundle.
        stageAssignee (Optional[Assignee]): The assignee of the current stage.
        commentsCount (Optional[int]): The count of comments associated with the bundle.
        createdAt (Optional[str]): The creation timestamp of the bundle.
        createdBy (Optional[Dict[str, Any]]): The user who created the bundle.
        attachments (List[Attachment]): The attachments associated with the bundle.
        gates (List[Gate]): The policy gates on the bundle.
    """

    id: str | None = None
    name: str | None = None
    state: str | None = None
    projectId: str | None = None
    projectName: str | None = None
    projectOwner: str | None = None
    policyId: str | None = None
    policyName: str | None = None
    stage: str | None = None
    stages: list[BundleStage] = []
    stageAssignee: Assignee | None = None
    commentsCount: int | None = None
    createdAt: str | None = None
    createdBy: dict[str, Any] | None = None
    attachments: list[Attachment] = []
    gates: list[Gate] = []


class AttachmentOverview(_Model):
    """
    An attachment paired with its owning bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the attachment.
        type (Optional[str]): The type of the attachment.
        identifier (Optional[Dict[str, Any]]): The identifier details of the attachment.
        bundle (Optional[Bundle]): The bundle that owns the attachment.
        createdAt (Optional[str]): The creation timestamp of the attachment.
        createdBy (Optional[Dict[str, Any]]): The user who created the attachment.
    """

    id: str | None = None
    type: str | None = None
    identifier: dict[str, Any] | None = None
    bundle: Bundle | None = None
    createdAt: str | None = None
    createdBy: dict[str, Any] | None = None


class Finding(_Model):
    """
    A finding on a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the finding.
        name (Optional[str]): The name of the finding.
        bundleId (Optional[str]): The bundle ID associated with the finding.
        policyId (Optional[str]): The policy ID associated with the finding.
        severity (Optional[str]): The severity of the finding.
        status (Optional[str]): The status of the finding.
        description (Optional[str]): The description of the finding.
        assignee (Optional[Assignee]): The user assigned to the finding.
        approver (Optional[Assignee]): The user who approved the finding.
        dueDate (Optional[str]): The due date of the finding.
        createdAt (Optional[str]): The creation timestamp of the finding.
        updatedAt (Optional[str]): The last updated timestamp of the finding.
    """

    id: str | None = None
    name: str | None = None
    bundleId: str | None = None
    policyId: str | None = None
    severity: str | None = None
    status: str | None = None
    description: str | None = None
    assignee: Assignee | None = None
    approver: Assignee | None = None
    dueDate: str | None = None
    createdAt: str | None = None
    updatedAt: str | None = None


class Approval(_Model):
    """
    An approval on a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the approval.
        name (Optional[str]): The name of the approval.
        bundleId (Optional[str]): The bundle ID associated with the approval.
        policyId (Optional[str]): The policy ID associated with the approval.
        status (Optional[str]): The status of the approval.
        approvers (Optional[List[Approver]]): The approvers configured for the approval.
        updatedAt (Optional[str]): The last updated timestamp of the approval.
    """

    id: str | None = None
    name: str | None = None
    bundleId: str | None = None
    policyId: str | None = None
    status: str | None = None
    approvers: list[Approver] | None = None
    updatedAt: str | None = None


class ArtifactResult(_Model):
    """
    A submitted evidence artifact result in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the result.
        artifactId (Optional[str]): The identifier of the artifact the result is for.
        artifactContent (Any): The submitted content of the artifact.
        evidenceId (Optional[str]): The evidence set ID associated with the result.
        bundleId (Optional[str]): The bundle ID associated with the result.
        createdBy (Optional[Dict[str, Any]]): The user who submitted the result.
        createdAt (Optional[str]): The creation timestamp of the result.
        isLatest (Optional[bool]): Indicates whether this is the latest result for the artifact.
    """

    id: str | None = None
    artifactId: str | None = None
    artifactContent: Any = None
    evidenceId: str | None = None
    bundleId: str | None = None
    createdBy: dict[str, Any] | None = None
    createdAt: str | None = None
    isLatest: bool | None = None


class ArtifactDraft(_Model):
    """
    A draft (unsubmitted) evidence artifact value in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the draft.
        artifactId (Optional[str]): The identifier of the artifact the draft is for.
        artifactContent (Any): The draft content of the artifact.
        evidenceId (Optional[str]): The evidence set ID associated with the draft.
        bundleId (Optional[str]): The bundle ID associated with the draft.
        userId (Optional[str]): The user who owns the draft.
        updatedAt (Optional[str]): The last updated timestamp of the draft.
    """

    id: str | None = None
    artifactId: str | None = None
    artifactContent: Any = None
    evidenceId: str | None = None
    bundleId: str | None = None
    userId: str | None = None
    updatedAt: str | None = None


class ComputedPolicy(_Model):
    """
    The result of submit-result-to-policy in the Domino Governance API.

    Attributes:
        bundle (Optional[Bundle]): The bundle the policy was computed against.
        policy (Optional[Policy]): The policy definition that was computed.
        results (List[ArtifactResult]): The submitted artifact results.
        drafts (List[ArtifactDraft]): The draft artifact values.
    """

    bundle: Bundle | None = None
    policy: Policy | None = None
    results: list[ArtifactResult] = []
    drafts: list[ArtifactDraft] = []


PaginatedBundles = Paginated[Bundle]
PaginatedPolicyOverviews = Paginated[PolicyOverview]
PaginatedAttachmentOverviews = Paginated[AttachmentOverview]
PaginatedFindings = Paginated[Finding]


# Requests
class CreateBundleBody(_Model):
    """
    Request body to create a bundle in the Domino Governance API.

    Attributes:
        name (str): The name of the new bundle.
        policyId (Optional[str]): The policy ID to associate with the new bundle.
        projectId (Optional[str]): The project ID to associate with the new bundle.
        additionalPolicyIds (Optional[List[str]]): Additional policy IDs to attach to the bundle.
    """

    name: str
    policyId: str | None = None
    projectId: str | None = None
    additionalPolicyIds: list[str] | None = None


class SubmitResultBody(_Model):
    """
    Request body for submit-result-to-policy in the Domino Governance API.

    Attributes:
        bundleId (str): The bundle to submit evidence for.
        policyId (str): The policy to submit evidence against.
        evidenceId (str): The evidence set the content belongs to.
        content (Dict[str, Any]): The evidence values keyed by artifact.
    """

    bundleId: str
    policyId: str
    evidenceId: str
    content: dict[str, Any] = {}


class UpdateBundleStageBody(_Model):
    """
    Request body to reassign a bundle stage in the Domino Governance API.

    Attributes:
        assignee (Optional[Union[Assignee, Dict[str, Any]]]): The user to assign,
            or omitted/None to clear the assignment.
    """

    assignee: Assignee | dict[str, Any] | None = None


class UpdateBundleBody(_Model):
    """
    Request body to transition a bundle in the Domino Governance API.

    Attributes:
        stage (Optional[str]): The stage to advance the bundle to.
        state (Optional[str]): The state to set on the bundle.
    """

    stage: str | None = None
    state: str | None = None
