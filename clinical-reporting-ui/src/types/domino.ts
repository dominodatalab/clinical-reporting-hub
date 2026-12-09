// Shared domain model for the Clinical Reporting Hub.
// Fields are largely optional because they come from the Domino governance/v4
// APIs (and the offline mock dataset), which return sparse/varying shapes.
import type { ReactNode } from 'react';

/**
 * Latest live snapshot time per dataset/volume, used to refine staleness.
 * `latestTime` is epoch ms (for comparison); `latestSnapshotTime` is for display.
 */
export interface RemoteSnapshotEntry {
  latestTime: number;
  latestSnapshotTime?: number | string;
}

export interface RemoteSnapshots {
  datasets?: Record<string, RemoteSnapshotEntry>;
  volumes?: Record<string, RemoteSnapshotEntry>;
}


export interface Terms {
  bundle: string;
  policy: string;
}

/** A user/assignee reference as returned in various governance payloads. */
export interface UserRef {
  id: string;
  name?: string;
  userName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  emailAddress?: string;
  editable?: boolean;
  showByDefault?: boolean;
}

/** A project collaborator (from /v4/projects/{id}/collaborators). */
export interface Member {
  id: string;
  userName?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  emailAddress?: string;
}

export type ProjectMembersCache = Record<string, Member[]>;

export interface StageInfo {
  name?: string;
  order?: number;
  id?: string;
}

export interface Stage {
  stage?: StageInfo;
  stageId?: string;
  assignee?: UserRef | null;
  assignedAt?: string | null;
  policyVersionId?: string;
}

export interface PolicyOverview {
  id: string;
  name?: string;
  status?: string;
  policyId?: string;
  /** Either a flat list of stage names (mock/list view) or rich stage objects (detail view). */
  stages?: Array<string | PolicyStage>;
}

export interface PolicyStage {
  name?: string;
  evidenceSet?: EvidenceSet[];
  approvals?: Array<{ evidence?: { id?: string } }>;
}

export interface EvidenceSet {
  id?: string;
  artifacts?: EvidenceArtifact[];
}

export interface EvidenceArtifactParam {
  name?: string;
  default?: unknown;
  label?: string;
}

export interface EvidenceArtifact {
  id: string;
  artifactType?: string;
  label?: string;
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

export interface Staleness {
  isStale: boolean;
  currentVersion: number;
  latestVersion: number;
  latestSnapshotTime?: number | string;
  versionsBehind?: number;
  sourceName?: string;
  remoteChecked?: boolean;
}

export interface Attachment {
  id: string;
  type?: string;
  identifier?: AttachmentIdentifier;
  createdAt?: string;
  createdBy?: UserRef;
  bundle?: { id?: string };
  _bundleId?: string;
  _staleness?: Staleness | null;
}

export interface Finding {
  id: string;
  name?: string;
  bundleId?: string;
  severity?: string;
  status?: string;
  description?: string;
  assignee?: UserRef | null;
  approver?: UserRef | null;
  dueDate?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Approval {
  id: string;
  name?: string;
  bundleId?: string;
  status?: string;
  approvers?: UserRef[];
  updatedAt?: string;
  updatedBy?: UserRef;
}

export interface Gate {
  id: string;
  name?: string;
  bundleId?: string;
  isOpen?: boolean;
  reason?: string;
}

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
  stageAssignee?: UserRef | null;
  commentsCount?: number;
  createdAt?: string;
  updatedAt?: string;
  createdBy?: UserRef;
  policyVersionId?: string;
  // Client-side enrichment attached at runtime.
  _policyVersionId?: string;
  _attachments?: Attachment[];
  _findings?: Finding[];
  _approvals?: Approval[];
  _gates?: Gate[];
  _enriched?: boolean;
}


export interface Project {
  id: string;
  name?: string;
  ownerId?: string;
  ownerUsername?: string;
  tags?: { tags?: Array<{ name?: string }> } | Array<{ name?: string }>;
}

/** A saved scope-filter preset (persisted to localStorage). */
export interface ScopePreset {
  name: string;
  projects?: string[];
  tags?: string[];
  myCurrentStage?: boolean;
  myFutureStage?: boolean;
  myPriorStage?: boolean;
  states?: string[];
  hiddenCols?: string[];
  shownStageCols?: string[];
}


/** { value, ...option } used by antd Select. */
export interface SelectOption {
  label: ReactNode;
  value: string;
  title?: string;
}
