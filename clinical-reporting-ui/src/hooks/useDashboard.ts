import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ApiError } from '../api/client';
import {
  listBundles,
  getBundleApprovals,
  getBundleFindings,
  getBundleGates,
  listPolicyOverviews,
  listAttachmentOverviews,
} from '../api/clients/governance';
import { getCurrentUser, listUsers } from '../api/clients/users';
import { listProjects, getProjectCollaborators } from '../api/clients/projects';
import { getDatasetSnapshots, getVolumeSnapshots } from '../api/clients/snapshots';
import { computeSnapshotStaleness, mergeRemoteStaleness } from '../utils/staleness';
import type {
  Bundle,
  UserRef,
  PolicyOverview,
  Project,
  Attachment,
  ProjectMembersCache,
  RemoteSnapshots,
  RemoteSnapshotEntry
} from '../types/domino';

/**
 * A Domino project tag as returned by the projects API. Values are sparse and
 * vary across taxonomy namespaces, so most fields are optional.
 *
 * @property id The id of the tag.
 * @property name The name of the tag.
 * @property namespaceLabel The label of the namespace the tag belongs to.
 * @property key The key of the tag.
 * @property value The value of the tag.
 * @property description The description of the tag.
 * @property isApproved Whether the tag is approved.
 */
export interface DominoTag {
  id?: string;
  name?: string;
  namespaceLabel?: string;
  key?: string;
  value?: string;
  description?: string;
  isApproved?: boolean;
}

/**
 * A lookup map of project IDs to arrays of DominoTag objects. Used to quickly
 * access the tags associated with a given project.
 */
export type ProjectTagsIndex = Record<string, DominoTag[]>;

/** The base data required to render the dashboard, excluding per-bundle approvals/findings/gates. */
export interface DashboardBase {
  bundles: Bundle[];
  currentUser: UserRef | null;
  policies: PolicyOverview[];
  projects: Project[];
  projectTagsMap: ProjectTagsIndex;
  projectMembersCache: ProjectMembersCache;
  allAttach: Attachment[];
}

/** The full dashboard data, including loading states and a refresh function. */
export interface DashboardData {
  bundles: Bundle[];
  loading: boolean;
  enriching: boolean;
  connected: boolean;
  /** The base-load error, if the dashboard failed to load (null on success). */
  error: Error | null;
  /** The HTTP status of the base-load error, when it was an ApiError (else null). */
  errorStatus: number | null;
  currentUser: UserRef | null;
  policies: PolicyOverview[];
  projects: Project[];
  projectTagsMap: ProjectTagsIndex;
  projectMembersCache: ProjectMembersCache;
  refresh: () => void;
}

/** The number of bundles to request per page when fetching all bundles. */
const BUNDLE_PAGE_SIZE = 200;
/** The maximum number of bundles to fetch in total when loading the dashboard. */
const BUNDLE_HARD_CAP = 2000;
/** The number of bundles to enrich (fetch approvals/findings/gates) in each batch. */
const ENRICH_BATCH_SIZE = 8;

/**
 * Page through /api/v1/governance/bundles until results are exhausted or a safety cap is hit.
 * The governance endpoint has historically been capped at 200/page with no
 * total field, so silent truncation looked normal. The loop terminates when a
 * partial page comes back or the hard cap is reached (surfaced in the console).
 *
 * @param pageSize The number of bundles to request per page.
 */
function fetchAllBundles(pageSize: number, hardCap: number): Promise<any[]> {
  let all: any[] = [];
  let offset = 0;
  function nextPage(): Promise<any[]> {
    return listBundles(pageSize, offset).then(function (resp) {
      const page = (resp && resp.data) || [];
      all = all.concat(page);
      offset += page.length;
      if (page.length < pageSize || all.length >= hardCap) {
        if (all.length >= hardCap && page.length === pageSize) {
          console.warn('[bundles] hit safety cap of ' + hardCap + '; more may exist upstream.');
        }
        return all;
      }
      return nextPage();
    });
  }
  return nextPage();
}

/**
 * Fetch current user, bundles, projects, policies, attachments and project
 * collaborators, resolve unknown assignee names, wire attachments onto bundles
 * and compute snapshot staleness. Returns the base payload without the
 * per-bundle approvals/findings/gates (those stream in separately).
 *
 * @returns A promise that resolves to the assembled dashboard base data.
 */
async function loadDashboardBase(): Promise<DashboardBase> {
  const [user, bundleList, projects, policiesResp, attachResp] = await Promise.all([
    getCurrentUser().catch(function (e) { console.error('users/self failed:', e); return null; }),
    fetchAllBundles(BUNDLE_PAGE_SIZE, BUNDLE_HARD_CAP),
    listProjects().catch(function () { return []; }),
    listPolicyOverviews().catch(function () { return { data: [] }; }),
    listAttachmentOverviews().catch(function () { return { data: [] }; }),
  ]);

  const policyList: any[] = (policiesResp as any).data || (Array.isArray(policiesResp) ? policiesResp : []);

  // Build project tags map and owner map from projects data.
  const tagsMap: ProjectTagsIndex = {};
  const projectOwnerMap: Record<string, any> = {};
  const projectsList: any[] = Array.isArray(projects) ? projects : [];
  projectsList.forEach(function (p: any) {
    if (p.tags && p.tags.length > 0) {
      tagsMap[p.id] = p.tags;
    }
    if (p.ownerUsername || p.ownerId) {
      projectOwnerMap[p.id] = {
        id: p.ownerId || '',
        userName: p.ownerUsername || '',
        firstName: '',
        lastName: '',
      };
    }
  });

  // Build attachment map by bundleId.
  const attachList: any[] = (attachResp as any).data || (Array.isArray(attachResp) ? attachResp : []);
  const attachMap: Record<string, any[]> = {};
  attachList.forEach(function (a: any) {
    const bid = a.bundle && a.bundle.id;
    if (bid) {
      if (!attachMap[bid]) attachMap[bid] = [];
      attachMap[bid].push(a);
    }
  });

  // Fetch collaborators for unique project IDs, merging each project owner.
  const uniqueProjectIds: Record<string, boolean> = {};
  bundleList.forEach(function (b: any) { if (b.projectId) uniqueProjectIds[b.projectId] = true; });
  const projectIds = Object.keys(uniqueProjectIds);
  const collabResults = await Promise.all(projectIds.map(function (pid: string) {
    return getProjectCollaborators(pid)
      .then(function (members: any) {
        const memberList: any[] = Array.isArray(members) ? members : [];
        const owner = projectOwnerMap[pid];
        if (owner && owner.userName) {
          const ownerAlreadyPresent = memberList.some(function (m: any) { return m.userName === owner.userName; });
          if (!ownerAlreadyPresent) memberList.unshift(owner);
        }
        return { pid: pid, members: memberList };
      })
      .catch(function () {
        const owner = projectOwnerMap[pid];
        return { pid: pid, members: owner && owner.userName ? [owner] : [] };
      });
  }));

  // Wire attachments onto bundles synchronously.
  bundleList.forEach(function (b: any) { b._attachments = attachMap[b.id] || []; });

  const membersCache: Record<string, any[]> = {};
  collabResults.forEach(function (r) { membersCache[r.pid] = r.members; });

  // Resolve unknown assignees: IDs with empty names not in the members cache.
  const unknownIds: Record<string, boolean> = {};
  bundleList.forEach(function (b: any) {
    const sa = b.stageAssignee;
    if (sa && sa.id && !sa.name) {
      const members = membersCache[b.projectId] || [];
      if (!members.some(function (m: any) { return m.id === sa.id; })) unknownIds[sa.id] = true;
    }
    (b.stages || []).forEach(function (s: any) {
      const a = s.assignee;
      if (a && a.id && !a.name) {
        const members2 = membersCache[b.projectId] || [];
        if (!members2.some(function (m: any) { return m.id === a.id; })) unknownIds[a.id] = true;
      }
    });
  });

  const unkKeys = Object.keys(unknownIds);
  if (unkKeys.length > 0) {
    console.info('[Assignee] Resolving', unkKeys.length, 'unknown assignee ID(s) via /api/users bulk fetch...');
    try {
      const allUsers = await listUsers();
      const userList: any[] = Array.isArray(allUsers) ? allUsers : [];
      const byId: Record<string, any> = {};
      const byUserName: Record<string, any> = {};
      userList.forEach(function (u: any) {
        if (u.id) byId[u.id] = u;
        if (u.userName) byUserName[u.userName] = u;
      });
      console.info('[Assignee] Fetched', userList.length, 'users. Looking up', unkKeys.length, 'unknown IDs...');
      let resolved = 0;
      bundleList.forEach(function (b: any) {
        function patchAssignee(a: any) {
          if (!a || !a.id || a.name) return;
          const u = byId[a.id] || byUserName[a.id];
          if (u) {
            a.name = u.userName || '';
            a.firstName = u.firstName || '';
            a.lastName = u.lastName || '';
            const members = membersCache[b.projectId] || [];
            if (!members.some(function (m: any) { return m.id === a.id; })) {
              members.push({ id: a.id, userName: u.userName, firstName: u.firstName, lastName: u.lastName });
            }
            resolved++;
          } else {
            console.warn('[Assignee] User ID not found in global users list:', a.id);
          }
        }
        patchAssignee(b.stageAssignee);
        (b.stages || []).forEach(function (s: any) { patchAssignee(s.assignee); });
      });
      console.info('[Assignee] Resolved', resolved, 'assignee(s) from global user list');
    } catch (err) {
      console.warn('[Assignee] Global users fetch failed, continuing with unknown assignees:', err);
    }
  }

  // Compute attachment staleness across all bundles.
  const allAttach: Attachment[] = [];
  bundleList.forEach(function (b: any) {
    (b._attachments || []).forEach(function (a: any) { a._bundleId = b.id; allAttach.push(a); });
  });
  computeSnapshotStaleness(allAttach);

  return {
    bundles: bundleList as Bundle[],
    currentUser: user && user.userName ? user : null,
    policies: policyList as PolicyOverview[],
    projects: projectsList as Project[],
    projectTagsMap: tagsMap,
    projectMembersCache: membersCache as ProjectMembersCache,
    allAttach,
  };
}

/**
 * Fetch per-bundle approvals/findings/gates in chunks so the governance API is
 * not hit with N*3 concurrent requests. Mutates the bundle objects in place.
 */
function enrichBundles(bundleList: any[], batchSize: number): Promise<void> {
  let i = 0;
  function runNextBatch(): Promise<void> {
    if (i >= bundleList.length) return Promise.resolve();
    const batch = bundleList.slice(i, i + batchSize);
    i += batchSize;
    return Promise.all(batch.map(function (bundle: any) {
      return Promise.all([
        getBundleApprovals(bundle.id).catch(function () { return []; }),
        getBundleFindings(bundle.id).catch(function () { return { data: [] }; }),
        getBundleGates(bundle.id).catch(function () { return []; }),
      ]).then(function (r) {
        bundle._approvals = Array.isArray(r[0]) ? r[0] : [];
        bundle._findings = (r[1] as any).data || (Array.isArray(r[1]) ? r[1] : []);
        bundle._gates = Array.isArray(r[2]) ? r[2] : [];
        bundle._enriched = true;
      });
    })).then(function () { return runNextBatch(); });
  }
  return runNextBatch();
}

/**
 * Checks Domino for the latest snapshot versions and refine staleness in place.
 * Returns true when any remote version was merged (so callers can re-render).
 *
 * @param allAttach The list of all attachments to check for staleness.
 * @returns A promise that resolves to true if any remote version was merged, false otherwise.
 */
async function checkRemoteStaleness(allAttach: Attachment[]): Promise<boolean> {
  const datasetIds: Record<string, boolean> = {};
  const volumeIds: Record<string, boolean> = {};
  allAttach.forEach(function (a) {
    const id = a.identifier || {};
    if (a.type === 'DatasetSnapshotFile' && id.datasetId) datasetIds[id.datasetId] = true;
    if (a.type === 'NetAppVolumeSnapshotFile' && id.volumeId) volumeIds[id.volumeId] = true;
  });

  const dsKeys = Object.keys(datasetIds);
  const volKeys = Object.keys(volumeIds);
  if (dsKeys.length === 0 && volKeys.length === 0) return false;

  const dsPromises = dsKeys.map(function (dsId: string) {
    return getDatasetSnapshots(dsId)
      .then(function (resp) {
        const latest = latestCreatedAt(resp.data);
        return latest ? { id: dsId, entry: latest } : null;
      })
      .catch(function () { return null; });
  });
  const volPromises = volKeys.map(function (volId: string) {
    return getVolumeSnapshots(volId)
      .then(function (resp) {
        const latest = latestCreatedAt(resp.data);
        return latest ? { id: volId, entry: latest } : null;
      })
      .catch(function () { return null; });
  });

  const [dsResults, volResults] = await Promise.all([Promise.all(dsPromises), Promise.all(volPromises)]);
  const remote: RemoteSnapshots = { datasets: {}, volumes: {} };
  let hasData = false;
  dsResults.forEach(function (r) { if (r) { remote.datasets![r.id] = r.entry; hasData = true; } });
  volResults.forEach(function (r) { if (r) { remote.volumes![r.id] = r.entry; hasData = true; } });

  if (hasData) {
    mergeRemoteStaleness(allAttach, remote);
    return true;
  }
  return false;
}

/**
 * Finds the latest createdAt timestamp in an array of snapshot entries.
 *
 * @param snaps An array of snapshot entries, each with an optional createdAt string.
 * @returns The RemoteSnapshotEntry with the latest timestamp, or null if none found.
 */
function latestCreatedAt(snaps?: Array<{ createdAt?: string }>): RemoteSnapshotEntry | null {
  let best: RemoteSnapshotEntry | null = null;
  (snaps || []).forEach(function (s) {
    if (!s.createdAt) return;
    const ms = Date.parse(s.createdAt);
    if (!isNaN(ms) && (best === null || ms > best.latestTime)) {
      best = { latestTime: ms, latestSnapshotTime: s.createdAt };
    }
  });
  return best;
}

/**
 * Loads the full dashboard dataset as a set of dependent React Query queries:
 * a base load (fast — renders the table), a background enrichment pass
 * (approvals/findings/gates), and a non-blocking remote-staleness refinement.
 * The enrichment and staleness passes mutate the base bundle objects in place;
 * `bundles` is re-referenced whenever any pass completes so the UI re-reads them.
 *
 * @returns An object containing the dashboard data, loading states, and a refresh function.
 */
export function useDashboard(): DashboardData {
  const base = useQuery<DashboardBase>({
    queryKey: ['dashboard', 'base'],
    queryFn: loadDashboardBase,
    structuralSharing: false,
  });

  const baseToken = base.dataUpdatedAt;
  const baseBundles = base.data?.bundles;
  const allAttach = base.data?.allAttach;

  const enrichment = useQuery<number>({
    queryKey: ['dashboard', 'enrichment', baseToken],
    queryFn: function () {
      return enrichBundles(baseBundles || [], ENRICH_BATCH_SIZE).then(function () { return baseToken; });
    },
    enabled: !!baseBundles,
    staleTime: Infinity,
  });

  const staleness = useQuery<boolean>({
    queryKey: ['dashboard', 'staleness', baseToken],
    queryFn: function () { return checkRemoteStaleness(allAttach || []); },
    enabled: !!baseBundles && enrichment.isSuccess,
    staleTime: Infinity,
  });

  // Re-reference the bundle array whenever the base load changes or the
  // enrichment / staleness passes mutate the bundle objects in place.
  const bundles = useMemo<Bundle[]>(function () {
    return base.data ? base.data.bundles.slice() : [];
  }, [base.data, enrichment.data, staleness.data]);

  return {
    bundles,
    loading: base.isPending,
    enriching: !enrichment.isSuccess,
    connected: base.isSuccess,
    error: base.isError ? ((base.error as Error) ?? new Error('Failed to load')) : null,
    errorStatus: base.error instanceof ApiError ? base.error.status : null,
    currentUser: base.data?.currentUser ?? null,
    policies: base.data?.policies ?? [],
    projects: base.data?.projects ?? [],
    projectTagsMap: base.data?.projectTagsMap ?? {},
    projectMembersCache: base.data?.projectMembersCache ?? {},
    refresh: function () { base.refetch(); },
  };
}
