import type { User } from './users';

// Policies

/**
 * A policy overview, which provides a summary of a policy and its stages.
 *
 * @property {string} id The unique identifier of the policy overview.
 * @property {string} [name] The name of the policy overview.
 * @property {string} [status] The status of the policy overview (e.g., "active", "inactive").
 * @property {string} [policyId] The unique identifier of the associated policy.
 * @property {PolicyStage[]} [stages] An array of policy stages associated with the policy overview.
 */
export interface PolicyOverview {
  id: string;
  name?: string;
  status?: string;
  policyId?: string;
  stages?: PolicyStage[];
}

/**
 * A policy stage, which is a step in a policy that requires evidence and approvals.
 *
 * @property {string} [name] The name of the policy stage.
 * @property {EvidenceSet[]} [evidenceSet] An array of evidence sets required by the policy stage.
 * @property {Array<{ evidence?: { id?: string } }>} [approvals] An array of approvals required by the policy stage, each containing an optional evidence ID.
 */
export interface PolicyStage {
  name?: string;
  evidenceSet?: EvidenceSet[];
  approvals?: Array<{ evidence?: { id?: string } }>;
}

/**
 * A set of evidence artifacts, which are pieces of evidence required by a policy stage.
 *
 * @property {string} [id] The unique identifier of the evidence set.
 * @property {EvidenceArtifact[]} [artifacts] An array of evidence artifacts in the set.
 */
export interface EvidenceSet {
  id?: string;
  artifacts?: EvidenceArtifact[];
}

/**
 * An evidence artifact, which is a piece of evidence required by a policy stage.
 *
 * @property {string} id The unique identifier of the artifact.
 * @property {string} [artifactType] The type of the artifact (e.g., "file", "script").
 * @property {string} [label] The label of the artifact.
 * @property {boolean} [required] Whether the artifact is required.
 * @property {object} [details] Additional details about the artifact, including help text, command, environment, hardware tier, and parameters.
 */
export interface EvidenceArtifact {
  id: string;
  artifactType?: string;
  label?: string;
  required?: boolean;
  details?: {
    helpText?: string;
    command?: string;
    environment?: string;
    environmentId?: string;
    hardwareTier?: string;
    hardwareTierId?: string;
    parameters?: EvidenceArtifactParam[];
    [k: string]: unknown;
  };
}

/**
 * A parameter for an evidence artifact.
 *
 * @property {string} [name] The name of the parameter.
 * @property {unknown} [default] The default value of the parameter.
 * @property {string} [label] The label of the parameter.
 */
export interface EvidenceArtifactParam {
  name?: string;
  default?: unknown;
  label?: string;
}

// Bundles

/**
 * The information about a stage in a bundle, which represents a step in the policy that the bundle is following.
 *
 * @property {string} [id] The unique identifier of the stage.
 * @property {string} [name] The name of the stage.
 * @property {number} [order] The order of the stage in the policy.
 */
export interface StageInfo {
  id?: string;
  name?: string;
  order?: number;
}

/**
 * A stage in a bundle, which represents a step in the policy that the bundle is following.
 *
 * @property {StageInfo} [stage] The information about the stage.
 * @property {string} [stageId] The unique identifier of the stage.
 * @property {User | null} [assignee] The user assigned to the stage, or null if unassigned.
 * @property {string | null} [assignedAt] The timestamp when the stage was assigned, or null if unassigned.
 * @property {string} [policyVersionId] The unique identifier of the policy version associated with the stage.
 */
export interface Stage {
  stage?: StageInfo;
  stageId?: string;
  assignee?: User | null;
  assignedAt?: string | null;
  policyVersionId?: string;
}

// Bundles

/**
 * A bundle, which represents a collection of evidence and approvals for a specific policy and project.
 *
 * @property {string} id The unique identifier of the bundle.
 * @property {string} [name] The name of the bundle.
 * @property {string} [state] The state of the bundle (e.g., "draft", "submitted").
 * @property {string} [projectId] The unique identifier of the associated project.
 * @property {string} [projectName] The name of the associated project.
 * @property {string} [projectOwner] The owner of the associated project.
 * @property {string} [policyId] The unique identifier of the associated policy.
 * @property {string} [policyName] The name of the associated policy.
 * @property {string} [stage] The current stage of the bundle.
 * @property {Stage[]} [stages] An array of stages in the bundle.
 * @property {User | null} [stageAssignee] The user assigned to the current stage, or null if unassigned.
 * @property {number} [commentsCount] The number of comments associated with the bundle.
 * @property {string} [createdAt] The timestamp when the bundle was created.
 * @property {string} [updatedAt] The timestamp when the bundle was last updated.
 * @property {User} [createdBy] The user who created the bundle.
 * @property {string} [policyVersionId] The unique identifier of the policy version associated with the bundle.
 * @property {Attachment[]} [attachments] An array of attachments associated with the bundle.
 */
export interface Bundle {
  id: string;
  name?: string;
  state?: string;
  projectId?: string;
  projectName?: string;
  projectOwner?: string;
  policyId?: string;
  policyName?: string;
  stage?: string;
  stages?: Stage[];
  stageAssignee?: User | null;
  commentsCount?: number;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: User;
  policyVersionId?: string;
  attachments?: Attachment[];
}

/**
 * An attachment associated with a bundle, which represents a file or other resource related to the bundle.
 *
 * @property {string} id The unique identifier of the attachment.
 * @property {string} [type] The type of the attachment (e.g., "file", "link").
 * @property {AttachmentIdentifier} [identifier] The identifier for the attachment, including filename, dataset ID, snapshot ID, and other details.
 * @property {string} [createdAt] The timestamp when the attachment was created.
 * @property {User} [createdBy] The user who created the attachment.
 * @property {{ id?: string }} [bundle] The bundle associated with the attachment, including its unique identifier.
 */
export interface Attachment {
  id: string;
  type?: string;
  identifier?: AttachmentIdentifier;
  createdAt?: string;
  createdBy?: User;
  bundle?: { id?: string };
}

/**
 * An identifier for an attachment, which includes details about the file or resource associated with the attachment.
 *
 * @property {string} [filename] The filename of the attachment.
 * @property {string} [name] The name of the attachment.
 * @property {string} [datasetId] The unique identifier of the dataset associated with the attachment.
 * @property {string} [datasetName] The name of the dataset associated with the attachment.
 * @property {string} [snapshotId] The unique identifier of the snapshot associated with the attachment.
 * @property {number} [snapshotVersion] The version number of the snapshot associated with the attachment.
 * @property {number | string} [snapshotCreationTime] The creation timestamp (epoch ms or ISO-8601 string) of the snapshot associated with the attachment.
 * @property {string} [volumeId] The unique identifier of the volume associated with the attachment.
 * @property {string} [volumeName] The name of the volume associated with the attachment.
 * @property {string} [branch] The branch name associated with the attachment.
 * @property {string} [commit] The commit hash associated with the attachment.
 */
export interface AttachmentIdentifier {
  filename?: string;
  name?: string;
  datasetId?: string;
  datasetName?: string;
  snapshotId?: string;
  snapshotVersion?: number;
  snapshotCreationTime?: number | string;
  volumeId?: string;
  volumeName?: string;
  branch?: string;
  commit?: string;
}

/**
 * A finding associated with a bundle, which represents an issue or observation related to the evidence and approvals in the bundle.
 *
 * @property {string} id The unique identifier of the finding.
 * @property {string} [name] The name of the finding.
 * @property {string} [bundleId] The unique identifier of the associated bundle.
 * @property {string} [severity] The severity level of the finding (e.g., "low", "medium", "high").
 * @property {string} [status] The status of the finding (e.g., "open", "closed").
 * @property {string} [description] A description of the finding.
 * @property {User | null} [assignee] The user assigned to address the finding, or null if unassigned.
 * @property {User | null} [approver] The user who approved the finding, or null if not approved.
 * @property {string} [dueDate] The due date for addressing the finding.
 * @property {string} [createdAt] The timestamp when the finding was created.
 * @property {string} [updatedAt] The timestamp when the finding was last updated.
 */
export interface Finding {
  id: string;
  name?: string;
  bundleId?: string;
  severity?: string;
  status?: string;
  description?: string;
  assignee?: User | null;
  approver?: User | null;
  dueDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * An approval associated with a bundle, which represents a decision made by one or more approvers regarding the evidence and approvals in the bundle.
 *
 * @property {string} id The unique identifier of the approval.
 * @property {string} [name] The name of the approval.
 * @property {string} [bundleId] The unique identifier of the associated bundle.
 * @property {string} [status] The status of the approval (e.g., "pending", "approved", "rejected").
 * @property {User[]} [approvers] An array of users who are responsible for approving the bundle.
 * @property {string} [updatedAt] The timestamp when the approval was last updated.
 * @property {User} [updatedBy] The user who last updated the approval.
 */
export interface Approval {
  id: string;
  name?: string;
  bundleId?: string;
  status?: string;
  approvers?: User[];
  updatedAt?: string;
  updatedBy?: User;
}

/**
 * A gate associated with a bundle, which represents a checkpoint or condition that must be met before the bundle can proceed to the next stage.
 *
 * @property {string} id The unique identifier of the gate.
 * @property {string} [name] The name of the gate.
 * @property {string} [bundleId] The unique identifier of the associated bundle.
 * @property {boolean} [isOpen] Whether the gate is currently open (true) or closed (false).
 * @property {string} [reason] A description of the reason for the gate's current state (open or closed).
 */
export interface Gate {
  id: string;
  name?: string;
  bundleId?: string;
  isOpen?: boolean;
  reason?: string;
}

// Evidence

/**
 * An evidence value, which represents the content and metadata of a piece of evidence submitted for a bundle.
 *
 * @property {unknown} [value] The content of the evidence.
 * @property {string} [submittedBy] The username of the user who submitted the evidence.
 * @property {string} [submittedAt] The timestamp when the evidence was submitted.
 * @property {string} [jobId] The unique identifier of the job that generated the evidence, if applicable.
 * @property {string} [jobStatus] The status of the job that generated the evidence, if applicable.
 * @property {Record<string, unknown>} [parameters] A record of parameters associated with the evidence submission.
 */
export interface EvidenceValue {
  value?: unknown;
  submittedBy?: string;
  submittedAt?: string;
  jobId?: string;
  jobStatus?: string;
  parameters?: Record<string, unknown>;
}

/** A mapping of evidence IDs to their corresponding evidence values. */
export type EvidenceMap = Record<string, EvidenceValue>;

/**
 * A detailed view of a bundle, which includes the bundle itself, the associated policy overview, and a mapping of evidence IDs to their corresponding evidence values.
 *
 * @property {Bundle} bundle The bundle object containing information about the bundle.
 * @property {PolicyOverview} policy The policy overview associated with the bundle.
 * @property {EvidenceMap} evidenceMap A mapping of evidence IDs to their corresponding evidence values.
 */
export interface BundleDetail {
  bundle: Bundle;
  policy: PolicyOverview;
  evidenceMap: EvidenceMap;
}

/**
 * The result of submitting evidence for a bundle, which includes the updated bundle, the associated policy overview, and any results or drafts related to the submission.
 *
 * @property {Bundle} [bundle] The updated bundle object after the evidence submission.
 * @property {PolicyOverview} [policy] The policy overview associated with the bundle.
 * @property {unknown[]} [results] An array of results related to the evidence submission.
 * @property {unknown[]} [drafts] An array of drafts related to the evidence submission.
 */
export interface EvidenceSubmissionResult {
  bundle?: Bundle;
  policy?: PolicyOverview;
  results?: unknown[];
  drafts?: unknown[];
}

/**
 * The result of a scripted check, which includes information about the job that performed the check, the parameters used, and the command executed.
 *
 * @property {string} [jobId] The unique identifier of the job that performed the scripted check.
 * @property {Record<string, unknown>} [parameters] A record of parameters used in the scripted check.
 * @property {string} [command] The command executed during the scripted check.
 * @property {Record<string, unknown>} [job] Additional information about the job that performed the scripted check.
 */
export interface ScriptedCheckResult {
  jobId?: string;
  parameters?: Record<string, unknown>;
  command?: string;
  job?: Record<string, unknown>;
}

/**
 * The result from reassigning a stage in a bundle, which includes information about the verification status, the actual and requested assignees, the stage details, and any debug information.
 *
 * @property {boolean} [verified] Whether the reassignment was verified successfully.
 * @property {User | null} [actualAssignee] The actual user assigned to the stage after reassignment, or null if unassigned.
 * @property {User | null} [assignee] The requested user to be assigned to the stage, or null if unassigned.
 * @property {Record<string, unknown>} [stage] Additional information about the stage being reassigned.
 * @property {{ isUnassign?: boolean; [k: string]: unknown }} [_debug] Debug information related to the reassignment, including whether it was an unassignment and any other relevant details.
 */
export interface StageReassignResult {
  verified?: boolean;
  actualAssignee?: User | null;
  assignee?: User | null;
  stage?: Record<string, unknown>;
  _debug?: { isUnassign?: boolean; [k: string]: unknown };
}

// Requests

/**
 * The request body for creating a new bundle, which includes the name of the bundle and optional identifiers for the associated policy and project.
 *
 * @property {string} name The name of the new bundle.
 * @property {string | null} [policyId] The unique identifier of the policy to associate with the new bundle, or null if not specified.
 * @property {string | null} [projectId] The unique identifier of the project to associate with the new bundle, or null if not specified.
 */
export interface CreateBundleRequest {
  name: string;
  policyId?: string | null;
  projectId?: string | null;
}

/**
 * The request body for submitting evidence for a bundle, which includes the unique identifier of the evidence and the content of the evidence.
 *
 * @property {string} evidenceId The unique identifier of the evidence being submitted.
 * @property {Record<string, unknown>} content A record containing the content of the evidence being submitted.
 */
export interface EvidenceSubmission {
  evidenceId: string;
  content: Record<string, unknown>;
}

/**
 * The request body for running a scripted check for a bundle and artifact, which includes the unique identifier of the evidence and the parameters for the check.
 *
 * @property {string} evidenceId The unique identifier of the evidence being checked.
 * @property {Record<string, unknown>} parameters A record containing the parameters for the scripted check.
 */
export interface ScriptedCheckRequest {
  evidenceId: string;
  parameters: Record<string, unknown>;
}

/**
 * The request body for transitioning a bundle to a new stage or state.
 *
 * @property {string | null} [stage] The unique identifier of the new stage, or null if not specified.
 * @property {string | null} [state] The unique identifier of the new state, or null if not specified.
 */
export interface TransitionRequest {
  stage?: string;
  state?: string;
}

/**
 * The request body for reassigning a stage in a bundle, which includes the unique identifier, username, and name of the user to be assigned to the stage.
 *
 * @property {string | null} [id] The unique identifier of the user, or null if not specified.
 * @property {string | null} [userName] The username of the user, or null if not specified.
 * @property {string | null} [name] The name of the user, or null if not specified.
 */
export interface StageAssignmentRequest {
  id?: string;
  userName?: string;
  name?: string;
}
