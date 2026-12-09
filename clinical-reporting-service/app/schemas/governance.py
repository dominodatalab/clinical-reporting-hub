"""Governance domain model: bundles (studies), policies, attachments, findings,
approvals, gates, stages, and the composite evidence payloads the Hub returns.

These are the Hub's own shapes. Services build them from the downstream
``app.clients.schemas.governance`` models. Field names mirror the frontend's
expected JSON so the wire contract is unchanged.
"""

from typing import Any

from pydantic import Field

from app.schemas.common import DomainModel
from app.schemas.users import UserRef

# Policies


class EvidenceArtifact(DomainModel):
    """
    An evidence artifact within an evidence set in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the evidence artifact.
        artifactType (Optional[str]): The type of the evidence artifact.
        label (Optional[str]): The label of the evidence artifact.
        required (Optional[bool]): Indicates whether the evidence artifact is required.
        details (Optional[Dict[str, Any]]): Additional details associated with the evidence artifact.
    """

    id: str | None = None
    artifactType: str | None = None
    label: str | None = None
    required: bool | None = None
    details: dict[str, Any] | None = None


class EvidenceArtifactParam(DomainModel):
    """
    A parameter associated with an evidence artifact in the Domino Governance API.

    Attributes:
        name (Optional[str]): The name of the parameter.
        default (Any): The default value of the parameter.
        label (Optional[str]): The label of the parameter.
    """

    name: str | None = None
    default: Any = None
    label: str | None = None


class EvidenceSet(DomainModel):
    """
    A set of evidence artifacts within a policy stage in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the evidence set.
        artifacts (Optional[List[EvidenceArtifact]]): A list of evidence artifacts associated with the evidence set.
    """

    id: str | None = None
    artifacts: list[EvidenceArtifact] | None = None


class PolicyStage(DomainModel):
    """
    A stage within a policy in the Domino Governance API.

    Attributes:
        name (Optional[str]): The name of the policy stage.
        evidenceSet (Optional[List[EvidenceSet]]): A list of evidence sets associated with the policy stage.
        approvals (Optional[List[Dict[str, Any]]]): A list of approvals associated
    """

    name: str | None = None
    evidenceSet: list[EvidenceSet] | None = None
    approvals: list[dict[str, Any]] | None = None


class PolicyOverview(DomainModel):
    """
    Overview of a policy in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the policy.
        name (Optional[str]): The name of the policy.
        status (Optional[str]): The status of the policy.
        policyId (Optional[str]): The policy ID associated with the policy.
        stages (Optional[List[PolicyStage]]): A list of stages associated with the policy.
    """

    id: str | None = None
    name: str | None = None
    status: str | None = None
    policyId: str | None = None
    stages: list[PolicyStage] | None = None


# Bundles


class StageInfo(DomainModel):
    """
    Information about a stage in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the stage.
        name (Optional[str]): The name of the stage.
        order (Optional[int]): The order of the stage.
    """

    id: str | None = None
    name: str | None = None
    order: int | None = None


class Stage(DomainModel):
    """
    A stage within a bundle in the Domino Governance API.

    Attributes:
        stage (Optional[StageInfo]): Information about the stage.
        stageId (Optional[str]): The unique identifier of the stage.
        assignee (Optional[UserRef]): The user assigned to the stage.
        assignedAt (Optional[str]): The timestamp when the stage was assigned.
        policyVersionId (Optional[str]): The policy version ID associated with the stage.
    """

    stage: StageInfo | None = None
    stageId: str | None = None
    assignee: UserRef | None = None
    assignedAt: str | None = None
    policyVersionId: str | None = None


class AttachmentIdentifier(DomainModel):
    """
    An identifier for an attachment in the Domino Governance API.

    Attributes:
        filename (Optional[str]): The filename of the attachment.
        name (Optional[str]): The name of the attachment.
        datasetId (Optional[str]): The dataset ID associated with the attachment.
        datasetName (Optional[str]): The dataset name associated with the attachment.
        snapshotId (Optional[str]): The snapshot ID associated with the attachment.
        snapshotVersion (Optional[int]): The snapshot version associated with the attachment.
        snapshotCreationTime (Optional[Union[int, str]]): The snapshot creation
            timestamp (epoch ms or ISO-8601 string) associated with the attachment.
        volumeId (Optional[str]): The volume ID associated with the attachment.
        volumeName (Optional[str]): The volume name associated with the attachment.
        branch (Optional[str]): The branch associated with the attachment.
        commit (Optional[str]): The commit associated with the attachment.
    """

    filename: str | None = None
    name: str | None = None
    datasetId: str | None = None
    datasetName: str | None = None
    snapshotId: str | None = None
    snapshotVersion: int | None = None
    snapshotCreationTime: int | str | None = None
    volumeId: str | None = None
    volumeName: str | None = None
    branch: str | None = None
    commit: str | None = None


class Attachment(DomainModel):
    """
    An attachment associated with a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the attachment.
        type (Optional[str]): The type of the attachment.
        identifier (Optional[AttachmentIdentifier]): The identifier of the attachment.
        createdAt (Optional[str]): The creation timestamp of the attachment.
        createdBy (Optional[UserRef]): The user who created the attachment.
        bundle (Optional[Dict[str, Any]]): Additional information about the attachment bundle.
    """

    id: str | None = None
    type: str | None = None
    identifier: AttachmentIdentifier | None = None
    createdAt: str | None = None
    createdBy: UserRef | None = None
    bundle: dict[str, Any] | None = None


class Bundle(DomainModel):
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
        stages (Optional[List[Stage]]): A list of stages associated with the bundle.
        stageAssignee (Optional[UserRef]): The assignee of the current stage of the bundle.
        commentsCount (Optional[int]): The count of comments associated with the bundle.
        createdAt (Optional[str]): The creation timestamp of the bundle.
        updatedAt (Optional[str]): The last updated timestamp of the bundle.
        createdBy (Optional[UserRef]): The user who created the bundle.
        policyVersionId (Optional[str]): The policy version ID associated with the bundle.
        attachments (Optional[List[Attachment]]): A list of attachments associated with the bundle.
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
    stages: list[Stage] | None = None
    stageAssignee: UserRef | None = None
    commentsCount: int | None = None
    createdAt: str | None = None
    updatedAt: str | None = None
    createdBy: UserRef | None = None
    policyVersionId: str | None = None
    attachments: list[Attachment] | None = None


class Finding(DomainModel):
    """
    A finding associated with a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the finding.
        name (Optional[str]): The name of the finding.
        bundleId (Optional[str]): The bundle ID associated with the finding.
        severity (Optional[str]): The severity of the finding.
        status (Optional[str]): The status of the finding.
        description (Optional[str]): The description of the finding.
        assignee (Optional[UserRef]): The user assigned to the finding.
        approver (Optional[UserRef]): The user who approved the finding.
        dueDate (Optional[str]): The due date of the finding.
        createdAt (Optional[str]): The creation timestamp of the finding.
        updatedAt (Optional[str]): The last updated timestamp of the finding.
    """

    id: str | None = None
    name: str | None = None
    bundleId: str | None = None
    severity: str | None = None
    status: str | None = None
    description: str | None = None
    assignee: UserRef | None = None
    approver: UserRef | None = None
    dueDate: str | None = None
    createdAt: str | None = None
    updatedAt: str | None = None


class Approval(DomainModel):
    """
    An approval associated with a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the approval.
        name (Optional[str]): The name of the approval.
        bundleId (Optional[str]): The bundle ID associated with the approval.
        status (Optional[str]): The status of the approval.
        approvers (Optional[List[UserRef]]): A list of users who approved the approval.
        updatedAt (Optional[str]): The last updated timestamp of the approval.
        updatedBy (Optional[UserRef]): The user who last updated the approval.
    """

    id: str | None = None
    name: str | None = None
    bundleId: str | None = None
    status: str | None = None
    approvers: list[UserRef] | None = None
    updatedAt: str | None = None
    updatedBy: UserRef | None = None


class Gate(DomainModel):
    """
    A gate associated with a bundle in the Domino Governance API.

    Attributes:
        id (Optional[str]): The unique identifier of the gate.
        name (Optional[str]): The name of the gate.
        bundleId (Optional[str]): The bundle ID associated with the gate.
        isOpen (Optional[bool]): Indicates whether the gate is open.
        reason (Optional[str]): The reason for the gate's status.
    """

    id: str | None = None
    name: str | None = None
    bundleId: str | None = None
    isOpen: bool | None = None
    reason: str | None = None


# Evidence


class EvidenceValue(DomainModel):
    """
    A single evidence value.

    Attributes:
        value (Any): The value of the evidence.
        submittedBy (Optional[str]): The user who submitted the evidence.
        submittedAt (Optional[str]): The timestamp when the evidence was submitted.
        jobId (Optional[str]): The job ID associated with the evidence submission.
        jobStatus (Optional[str]): The status of the job associated with the evidence submission.
        parameters (Optional[Dict[str, Any]]): Additional parameters associated with the evidence submission.
    """

    value: Any = None
    submittedBy: str | None = None
    submittedAt: str | None = None
    jobId: str | None = None
    jobStatus: str | None = None
    parameters: dict[str, Any] | None = None


EvidenceMap = dict[str, EvidenceValue]


class BundleDetail(DomainModel):
    """
    Composite payload returned by the Hub for a bundle detail view.

    Attributes:
        bundle (Bundle): The bundle information.
        policy (PolicyOverview): The policy overview associated with the bundle.
        evidenceMap (EvidenceMap): A mapping of evidence IDs to their corresponding evidence values.
    """

    bundle: Bundle
    policy: PolicyOverview
    evidenceMap: EvidenceMap = {}


class EvidenceSubmissionResult(DomainModel):
    """
    Result of submitting evidence values for a bundle, including read-back verification.

    Attributes:
        bundle (Optional[Bundle]): The bundle information.
        policy (Optional[PolicyOverview]): The policy overview associated with the bundle.
        results (List[Dict[str, Any]]): A list of results for each submitted evidence value.
        drafts (List[Dict[str, Any]]): A list of draft evidence values that
    """

    bundle: Bundle | None = None
    policy: PolicyOverview | None = None
    results: list[dict[str, Any]] = []
    drafts: list[dict[str, Any]] = []


class ScriptedCheckResult(DomainModel):
    """
    Result of running a scripted check, including read-back verification.

    Attributes:
        jobId (Optional[str]): The job ID associated with the scripted check.
        parameters (Dict[str, Any]): The parameters used for the scripted check.
        command (Optional[str]): The command executed for the scripted check.
        job (Optional[Dict[str, Any]]): Additional job information associated with the scripted check
    """

    jobId: str | None = None
    parameters: dict[str, Any] = {}
    command: str | None = None
    job: dict[str, Any] | None = None


class StageReassignResult(DomainModel):
    """
    Result of reassigning (or clearing) a stage owner, including read-back verification.

    Attributes:
        verified (Optional[bool]): Indicates whether the reassignment was verified.
        actualAssignee (Optional[UserRef]): The actual assignee of the stage after reassignment.
        assignee (Optional[UserRef]): The requested assignee for the stage.
        stage (Optional[Dict[str, Any]]): Additional information about the stage after reassignment.
        debug (Optional[Dict[str, Any]]): Debug information related to the reassignment operation
    """

    verified: bool | None = None
    actualAssignee: UserRef | None = None
    assignee: UserRef | None = None
    stage: dict[str, Any] | None = None
    debug: dict[str, Any] | None = Field(default=None, alias="_debug")


# Requests


class CreateBundleRequest(DomainModel):
    """
    Request to create a new bundle in the Domino Governance API.

    Attributes:
        name (str): The name of the new bundle.
        policyId (Optional[str]): The policy ID to associate with the new bundle.
        projectId (Optional[str]): The project ID to associate with the new bundle.
    """

    name: str
    policyId: str | None = None
    projectId: str | None = None


class EvidenceSubmission(DomainModel):
    """
    Request to submit evidence values for a bundle in the Domino Governance API.

    Attributes:
        evidenceId (str): The unique identifier of the evidence to submit.
        content (Dict[str, Any]): A dictionary containing the evidence values to submit.
    """

    evidenceId: str
    content: dict[str, Any] = {}


class ScriptedCheckRequest(DomainModel):
    """
    Request to run a scripted check for a bundle in the Domino Governance API.

    Attributes:
        evidenceId (str): The unique identifier of the evidence to check.
        parameters (Dict[str, Any]): A dictionary containing the parameters for the scripted check.
    """

    evidenceId: str
    parameters: dict[str, Any] = {}


class TransitionRequest(DomainModel):
    """
    Request to transition a bundle to a new stage or state in the Domino Governance API.

    Attributes:
        stage (Optional[str]): The new stage to transition the bundle to.
        state (Optional[str]): The new state to transition the bundle to.
    """

    stage: str | None = None
    state: str | None = None


class StageReassignRequest(DomainModel):
    """
    Request to reassign (or clear) a stage owner in the Domino Governance API.

    Attributes:
        assignee (Optional[Dict[str, Any]]): The user to assign as the stage owner, or None to unassign.
    """

    assignee: dict[str, Any] | None = None
