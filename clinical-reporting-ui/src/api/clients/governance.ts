import { api } from '../client';
import type { ListResponse } from '../types/common';
import {
  Bundle,
  Approval,
  Finding,
  Gate,
  PolicyOverview,
  Attachment,
  CreateBundleRequest,
  BundleDetail,
  EvidenceSubmission,
  ScriptedCheckRequest,
  StageAssignmentRequest,
  StageReassignResult, TransitionRequest, ScriptedCheckResult, EvidenceSubmissionResult,
} from '../types/governance';

// Policies

/** List all policies.
 *
 * @returns A promise that resolves to a list of policies.
 */
export function listPolicyOverviews(): Promise<ListResponse<PolicyOverview>> {
  return api.get<ListResponse<PolicyOverview>>('api/v1/governance/policy-overviews');
}

// Attachments

/** List all attachment overviews.
 *
 * @returns A promise that resolves to a list of attachment overviews.
 */
export function listAttachmentOverviews(): Promise<ListResponse<Attachment>> {
  return api.get<ListResponse<Attachment>>('api/v1/governance/attachment-overviews');
}

// Bundles

/** Lists all bundles.
 *
 * @param limit The maximum number of bundles to return.
 * @param offset The number of bundles to skip.
 * @returns A promise that resolves to a list of bundles.
 */
export function listBundles(limit: number, offset: number): Promise<ListResponse<Bundle>> {
  return api.get<ListResponse<Bundle>>(`api/v1/governance/bundles?limit=${limit}&offset=${offset}`);
}

/** Creates a new bundle.
 *
 * @param body The request body containing the bundle name, policy ID, and project ID.
 * @returns A promise that resolves to an object containing the new bundle ID.
 */
export function createBundle(body: CreateBundleRequest): Promise<{ id?: string }> {
  return api.post<{ id?: string }>('api/v1/governance/bundles', body);
}

/** Gets the details of a specific bundle, including its policy and evidence.
 *
 * @param bundleId The ID of the bundle.
 * @returns A promise that resolves to the bundle details.
 */
export function getBundleDetail(bundleId: string): Promise<BundleDetail> {
  return api.get<BundleDetail>(`api/v1/governance/bundles/${bundleId}/detail`);
}

/** Lists all approvals for a specific bundle.
 *
 * @param bundleId The ID of the bundle.
 * @returns A promise that resolves to a list of approvals.
 */
export function getBundleApprovals(bundleId: string): Promise<Approval[]> {
  return api.get<Approval[]>(`api/v1/governance/bundles/${bundleId}/approvals`);
}

/** Lists all findings for a specific bundle.
 *
 * @param bundleId The ID of the bundle.
 * @returns A promise that resolves to a list of findings.
 */
export function getBundleFindings(bundleId: string): Promise<ListResponse<Finding>> {
  return api.get<ListResponse<Finding>>(`api/v1/governance/bundles/${bundleId}/findings`);
}

/** Lists all gates for a specific bundle.
 *
 * @param bundleId The ID of the bundle.
 * @returns A promise that resolves to a list of gates.
 */
export function getBundleGates(bundleId: string): Promise<Gate[]> {
  return api.get<Gate[]>(`api/v1/governance/bundles/${bundleId}/gates`);
}

/** Submits evidence for a specific bundle.
 *
 * @param bundleId The ID of the bundle.
 * @param req The evidence submission request containing the evidence ID and content.
 * @returns A promise that resolves when the evidence is submitted.
 */
export function submitEvidence(bundleId: string, req: EvidenceSubmission): Promise<EvidenceSubmissionResult> {
  return api.post(`api/v1/governance/bundles/${bundleId}/evidence`, req);
}

/** Transitions a bundle to a new stage or state.
 *
 * @param bundleId The ID of the bundle.
 * @param body The request body containing the new stage or state.
 * @returns A promise that resolves when the transition is complete.
 */
export function transitionBundle(bundleId: string, body: TransitionRequest): Promise<unknown> {
  return api.post(`api/v1/governance/bundles/${bundleId}/transition`, body);
}

/** Runs a scripted check for a specific bundle and artifact.
 *
 * @param bundleId The ID of the bundle.
 * @param artifactId The ID of the artifact.
 * @param req The scripted check request containing the evidence ID and parameters.
 * @returns A promise that resolves to an object containing the job ID of the scripted check.
 */
export function runScriptedCheck(bundleId: string, artifactId: string, req: ScriptedCheckRequest,): Promise<ScriptedCheckResult> {
  return api.post<ScriptedCheckResult>(`api/v1/governance/bundles/${bundleId}/scripted-check/${artifactId}`, req);
}

/** Reassigns a stage to a new assignee or unassigns it.
 *
 * @param bundleId The ID of the bundle.
 * @param stageId The ID of the stage.
 * @param body The request body containing the new assignee or null to unassign.
 * @returns A promise that resolves to the response containing the actual assignee and stage information.
 */
export function reassignStage(bundleId: string, stageId: string, body: { assignee: StageAssignmentRequest | null },): Promise<StageReassignResult> {
  return api.patch<StageReassignResult>(`api/v1/governance/bundles/${bundleId}/stages/${stageId}`, body);
}
