import { useState, useEffect, useRef, Fragment } from 'react';
import type { ReactNode, ReactElement, CSSProperties, MouseEvent as ReactMouseEvent, ComponentType } from 'react';
import { Tag, Progress, Empty, Alert, Tooltip, Spin, Select, Modal, Button, Drawer, Tabs, message, notification } from 'antd';
import { TableOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { useProjectGitInfo } from '../hooks/useProjects';
import { useBundleDetail } from '../hooks/useBundleDetail';
import {
  submitEvidence,
  transitionBundle,
  runScriptedCheck,
  reassignStage,
} from '../api/clients/governance';
import { DEFAULT_TERMS } from '../constants';
import { color, ref } from '../theme';
import { parseServerError } from '../utils/format';
import { isDataExplorerFile, buildDataExplorerPath, buildDataExplorerUrl, openDataExplorer } from '../utils/dataExplorer';
import { countStaleAttachments } from '../utils/staleness';
import { stateColor, approvalStatusColor, approvalStatusLabel, severityColor, findingStatusTag } from '../utils/status';
import { getDominoBundleUrl, getBundleProgress } from '../utils/bundle';
import { isAgentPopulated } from '../utils/agent';
import EvidenceStageSection from './EvidenceStageSection';
import EvidenceField from './EvidenceField';
import ScriptedCheckRow from './ScriptedCheckRow';
import type {
  Bundle, Terms, ProjectMembersCache, Attachment, AttachmentIdentifier,
  PolicyOverview, EvidenceSet, EvidenceArtifact, Member, Finding, Approval, Gate, Stage, UserRef,
} from '../types/domino';
import type { EvidenceMap } from '../api/types/governance';

// @ant-design/icons ships components whose props clash with the installed
// @types/react (onPointerEnterCapture etc). Cast to the minimal shape we use,
// matching the convention in the other converted components.
const TableIcon = TableOutlined as unknown as ComponentType<{ style?: CSSProperties }>;

interface DetailDrawerProps {
  bundle: Bundle | null;
  visible: boolean;
  onClose: () => void;
  terms?: Terms;
  dataExplorerUrl?: string | null;
  projectMembersCache?: ProjectMembersCache;
  initialView?: string | null;
  initialStage?: string | null;
  debugMode?: boolean;
}

// GitInfo and BundleDetailResponse are defined alongside their API clients
// (../api/projects, ../api/governance) and imported above.

// An artifact's free-form `details` blob, narrowed to the fields this view reads.
interface ArtifactDetails {
  label?: string;
  name?: string;
  text?: string;
  [k: string]: unknown;
}

// Artifacts in the policy detail carry a `required` flag not present on the
// base domain type.
interface StageArtifact extends EvidenceArtifact {
  required?: boolean;
}

interface ApprovalEvidence {
  id?: string;
  artifacts?: EvidenceArtifact[];
}

// Rich (detail-view) stage shape. In the detail payload stages are always
// objects (never bare name strings), and approvals carry an evidence block.
interface RichStage {
  name: string;
  evidenceSet?: EvidenceSet[];
  approvals?: Array<{ evidence?: ApprovalEvidence }>;
}

function DetailDrawer(props: DetailDrawerProps) {
  // Typed non-null: the render body early-returns null when props.bundle is
  // absent, and every hook that runs before that guard (the detail query, the
  // git-info hook) re-checks bundle at runtime. The cast keeps the deferred
  // render-helper closures (which TS can't flow-narrow) free of null noise.
  const bundle = props.bundle as Bundle;
  const visible = props.visible;
  const onClose = props.onClose;
  const terms = props.terms || DEFAULT_TERMS;
  const B = terms.bundle;
  const P = terms.policy;
  const deUrl = props.dataExplorerUrl || null;
  const projectMembersCache = props.projectMembersCache || {};
  const initialView = props.initialView || null;
  const initialStage = props.initialStage || null;  // explicit stage to expand

  const _view = useState<string>('evidence');
  const activeView = _view[0];
  const setActiveView = _view[1];

  // Reset to initialView (or Attachments) when a new bundle is selected
  const bundleId = bundle ? (bundle.id || bundle.name) : null;
  useEffect(function() { setActiveView(initialView || 'evidence'); }, [bundleId, initialView]);

  // Evidence view: lazy-load consolidated detail via React Query. Hooks MUST
  // run on every render, so these are declared before the !bundle early-return.
  // /detail is fetched when the user lands on Evidence, Attachments or Overview.
  const evidenceViewActive = activeView === 'evidence' || activeView === 'attachments' || activeView === 'overview';
  const detailQuery = useBundleDetail(bundle ? bundle.id : null, evidenceViewActive);
  const evidenceData = detailQuery.data ?? null;
  const evidenceLoading = detailQuery.isFetching;
  const evidenceError = detailQuery.error ? ((detailQuery.error as Error).message || String(detailQuery.error)) : null;
  const _evF = useState<Record<string, any>>({});     const evidenceForm = _evF[0];    const setEvidenceForm = _evF[1];   // artifactId -> current value
  const _evD = useState<Record<string, boolean>>({});     const evidenceDirty = _evD[0];   const setEvidenceDirty = _evD[1];  // artifactId -> true
  const _evS = useState<Record<string, boolean>>({});     const evidenceSaving = _evS[0];  const setEvidenceSaving = _evS[1]; // evidenceSetId -> true
  const _evR = useState<Record<string, boolean>>({});     const checkRunning = _evR[0];    const setCheckRunning = _evR[1];   // artifactId -> true
  // Auto-save plumbing. The save handler is captured into this ref each
  // render so the debounced timer always calls the freshest closure (with
  // the latest evidenceForm + evidenceDirty values), instead of a stale
  // snapshot from the render that scheduled it.
  const autoSaveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});      // evidenceSetId -> setTimeout handle
  const autoSaveHandlerRef = useRef<((evSetId: string) => void) | null>(null);
  const artifactToEvSetRef = useRef<Record<string, string | undefined>>({});  // artifactId -> evidenceSetId, populated during render
  function scheduleAutoSave(evSetId: string) {
    if (!evSetId) return;
    if (autoSaveTimers.current[evSetId]) clearTimeout(autoSaveTimers.current[evSetId]);
    autoSaveTimers.current[evSetId] = setTimeout(function() {
      delete autoSaveTimers.current[evSetId];
      const fn = autoSaveHandlerRef.current;
      if (typeof fn === 'function') fn(evSetId);
    }, 1200);
  }
  // Save feedback state
  const _sa = useState<Record<string, number>>({});  const savedAt = _sa[0];   const setSavedAt = _sa[1];     // evidenceSetId -> Date
  const _fl = useState<Record<string, boolean>>({});  const flashSet = _fl[0];  const setFlashSet = _fl[1];    // artifactId -> true (briefly)
  // Stage transition state
  const _tr = useState<boolean>(false); const transitioning = _tr[0]; const setTransitioning = _tr[1];
  // Focused stage: only one stage's evidence renders at a time. Defaults
  // to the active stage when the drawer opens; the user can swap by
  // clicking another circle in the stepper. Null = "fall back to active".
  // Reset whenever the user opens a different bundle so we don't carry
  // over an out-of-range index across bundles with different stage counts.
  const _focus = useState<number | null>(null); const focusedStageIdx = _focus[0]; const setFocusedStageIdx = _focus[1];
  useEffect(function() { setFocusedStageIdx(null); }, [bundleId]);
  // Drawer width: drag-to-resize via a handle on the left edge.
  // Width is persisted to localStorage on mouseup (not on every frame).
  const _dw = useState<number>(function() {
    try {
      const v = parseInt(localStorage.getItem('domino:drawerWidth') || '0', 10);
      if (v >= 360 && v <= 2000) return v;
    } catch (e) {}
    return 560;
  });
  const drawerWidth = _dw[0]; const setDrawerWidth = _dw[1];

  // Git provider info for the bundle's project, fetched on demand so the
  // Attachments tab can build GitHub blob URLs for Code-category files.
  // Stays {} until the lazy fetch resolves; null entries are cached for
  // projects with no git repo so we don't refetch on every render.
  // Git-provider info for the bundle's project (React Query handles the
  // per-project caching and the not-fetched-yet / no-repo cases).
  const { data: gitInfo } = useProjectGitInfo(bundle?.projectId);

  // useRef-style closure for drag state (need to read live values inside
  // the document-level mousemove handler).
  const dragRef = useRef<{ active: boolean; startX: number; startW: number }>({ active: false, startX: 0, startW: 0 });
  function onResizeStart(e: ReactMouseEvent) {
    dragRef.current = { active: true, startX: e.clientX, startW: drawerWidth };
    document.body.style.cursor = 'ew-resize';
    document.body.style.userSelect = 'none';
    document.addEventListener('mousemove', onResizeMove);
    document.addEventListener('mouseup', onResizeEnd);
    e.preventDefault();
  }
  function onResizeMove(e: MouseEvent) {
    if (!dragRef.current.active) return;
    // Drawer is on the right; dragging LEFT (decreasing clientX) widens it.
    const delta = dragRef.current.startX - e.clientX;
    const maxW = Math.max(400, window.innerWidth - 40);
    const w = Math.max(360, Math.min(maxW, dragRef.current.startW + delta));
    setDrawerWidth(w);
  }
  function onResizeEnd() {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    document.body.style.cursor = '';
    document.body.style.userSelect = '';
    document.removeEventListener('mousemove', onResizeMove);
    document.removeEventListener('mouseup', onResizeEnd);
    try { localStorage.setItem('domino:drawerWidth', String(drawerWidth)); } catch (e) {}
  }
  // Persist the latest width on every change (covers double-click reset too).
  useEffect(function() {
    try { localStorage.setItem('domino:drawerWidth', String(drawerWidth)); } catch (e) {}
  }, [drawerWidth]);
  // Double-click resets to default 560px.
  function onResizeDoubleClick() { setDrawerWidth(560); }

  // Force a re-fetch of the consolidated detail (after a save, transition,
  // run, reassign, agent job completion, or the manual Refresh button).
  function reloadEvidence() { detailQuery.refetch(); }

  // Each time a fresh /detail payload lands: seed the editable form from the
  // submitted evidence, clear dirty flags, and pulse any field that went from
  // empty to populated (e.g. an agent just wrote it). The previous evidence
  // map for this bundle is kept in a ref so reloads can diff against it; a
  // different bundle (or first load) diffs against {}, flashing all populated
  // fields, matching the prior behavior.
  const prevEvMapRef = useRef<{ bundleId: string | null; map: EvidenceMap }>({ bundleId: null, map: {} });
  useEffect(function() {
    const data = detailQuery.data;
    if (!data) return;
    const em = data.evidenceMap || {};
    const seed: Record<string, any> = {};
    Object.keys(em).forEach(function(aid) {
      const v = em[aid] && em[aid].value;
      if (v !== undefined && v !== null && (typeof v !== 'object' || Array.isArray(v))) {
        seed[aid] = v;
      }
    });
    setEvidenceForm(seed);
    setEvidenceDirty({});

    function wasEmpty(v: unknown) {
      return v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);
    }
    const bid = data.bundle && data.bundle.id || null;
    const prevMap: EvidenceMap = prevEvMapRef.current.bundleId === bid ? prevEvMapRef.current.map : {};
    const newlyPopulated: Record<string, boolean> = {};
    Object.keys(em).forEach(function(aid) {
      const beforeV = prevMap[aid] && prevMap[aid].value;
      const afterV = em[aid] && em[aid].value;
      if (wasEmpty(beforeV) && !wasEmpty(afterV)) {
        newlyPopulated[aid] = true;
      }
    });
    if (Object.keys(newlyPopulated).length > 0) {
      setFlashSet(function(prev) { return Object.assign({}, prev, newlyPopulated); });
      setTimeout(function() {
        setFlashSet(function(prev) {
          const next = Object.assign({}, prev);
          Object.keys(newlyPopulated).forEach(function(k) { delete next[k]; });
          return next;
        });
      }, 2000);
    }
    prevEvMapRef.current = { bundleId: bid, map: em };
  }, [detailQuery.data]);

  if (!bundle) return null;

  const dominoUrl = getDominoBundleUrl(bundle);

  // Counts for dropdown labels
  const findingsCount = bundle._findings ? bundle._findings.length : 0;
  const approvalsCount = bundle._approvals ? bundle._approvals.length : 0;
  const gatesCount = bundle._gates ? bundle._gates.length : 0;
  // Prefer attachments from the freshly fetched /detail bundle when
  // available - the app-level _attachments cache is populated at page
  // load and goes stale once the agent attaches new files mid-session.
  const freshAttachments = evidenceData && evidenceData.bundle && evidenceData.bundle.attachments;
  const effectiveAttachments = (freshAttachments && freshAttachments.length >= ((bundle._attachments || []).length))
    ? freshAttachments
    : (bundle._attachments || []);
  const attachCount = effectiveAttachments.length;
  const staleCount = countStaleAttachments(bundle);

  // Stage Timeline tab was consolidated into Evidence (assignee select
  // now lives on each stage header in the Evidence tab).
  const viewOptions = [
    { value: 'evidence', label: 'Evidence' },
    { value: 'attachments', label: 'Attachments' + (attachCount > 0 ? ' (' + attachCount + ')' : '') + (staleCount > 0 ? ' ⚠' : '') },
    { value: 'overview', label: B + ' Overview' },
    { value: 'findings', label: 'Findings' + (findingsCount > 0 ? ' (' + findingsCount + ')' : '') },
    { value: 'approvals', label: 'Approvals' + (approvalsCount > 0 ? ' (' + approvalsCount + ')' : '') },
    { value: 'gates', label: 'Gates' + (gatesCount > 0 ? ' (' + gatesCount + ')' : '') },
  ];

  // ── View: Overview ──────────────────────────────────────────
  function renderOverview() {
    return (
      <div>
        <div className="detail-field"><span className="detail-field-label">State</span><span className="detail-field-value"><Tag color={stateColor(bundle.state)}>{bundle.state}</Tag></span></div>
        <div className="detail-field"><span className="detail-field-label">Project</span><span className="detail-field-value">{bundle.projectName || '–'}</span></div>
        <div className="detail-field"><span className="detail-field-label">{P}</span><span className="detail-field-value">{bundle.policyName || '–'}</span></div>
        <div className="detail-field"><span className="detail-field-label">Current Stage</span><span className="detail-field-value">{bundle.stage || '–'}</span></div>
        <div className="detail-field"><span className="detail-field-label">Progress</span><span className="detail-field-value"><Progress percent={getBundleProgress(bundle)} size="small" strokeColor="#543FDE" /></span></div>
        {bundle.stageAssignee && bundle.stageAssignee.name
          ? <div className="detail-field"><span className="detail-field-label">Stage Owner</span><span className="detail-field-value">{bundle.stageAssignee.name}</span></div>
          : null}
        <div className="detail-field"><span className="detail-field-label">Created</span><span className="detail-field-value">{bundle.createdAt ? dayjs(bundle.createdAt).format('MMM D, YYYY') : '–'}</span></div>
        {bundle.createdBy
          ? <div className="detail-field"><span className="detail-field-label">Created by</span><span className="detail-field-value">{bundle.createdBy.name || bundle.createdBy.userName || '–'}</span></div>
          : null}
        {bundle.updatedAt
          ? <div className="detail-field"><span className="detail-field-label">Last updated</span><span className="detail-field-value">{dayjs(bundle.updatedAt).fromNow()}</span></div>
          : null}
      </div>
    );
  }

  // ── View: Findings ──────────────────────────────────────────
  function renderFindings() {
    if (findingsCount === 0) return <Empty description="No findings recorded." />;
    const fpUrl = getDominoBundleUrl(bundle, { findingsPage: true });
    return (
      <div>
        {fpUrl ? <div style={{ marginBottom: 12, textAlign: 'right' }}><a href={fpUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: '#543FDE' }}>{'View all in Domino ↗'}</a></div> : null}
        {bundle._findings!.map(function(f: Finding, i: number) {
          const fUrl = f.id ? getDominoBundleUrl(bundle, { findingId: f.id }) : null;
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 0', borderBottom: `1px solid ${color.borderDivider}` }}>
              <Tag color={severityColor(f.severity)} style={{ color: '#fff', border: 'none', minWidth: 28, textAlign: 'center' }}>{f.severity}</Tag>
              {fUrl
                ? <a href={fUrl} target="_blank" rel="noopener noreferrer" style={{ flex: 1, fontSize: 13, color: '#543FDE', textDecoration: 'none' }} title="View finding in Domino">{f.name}</a>
                : <span style={{ flex: 1, fontSize: 13 }}>{f.name}</span>}
              {findingStatusTag(f.status)}
            </div>
          );
        })}
      </div>
    );
  }

  // ── View: Approvals ─────────────────────────────────────────
  function renderApprovals() {
    if (approvalsCount === 0) return <Empty description="No approvals configured." />;
    return (
      <div>
        {bundle._approvals!.map(function(a: Approval, i: number) {
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 0', borderBottom: `1px solid ${color.borderDivider}` }}>
              <span style={{ background: approvalStatusColor(a.status), width: 10, height: 10, borderRadius: '50%', flexShrink: 0 }} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 500, fontSize: 13 }}>{a.name}</div>
                <div style={{ fontSize: 12, color: '#8F8FA3', marginTop: 2 }}>{approvalStatusLabel(a.status)}</div>
                {a.approvers && a.approvers.length > 0
                  ? <div style={{ fontSize: 11, color: '#65657B', marginTop: 2 }}>{a.approvers.map(function(ap: UserRef) { return ap.name; }).join(', ')}</div>
                  : null}
              </div>
              {a.updatedAt ? <span style={{ fontSize: 11, color: color.textDisabled, flexShrink: 0 }}>{dayjs(a.updatedAt).fromNow()}</span> : null}
            </div>
          );
        })}
      </div>
    );
  }

  // ── View: Gates ─────────────────────────────────────────────
  function renderGates() {
    if (gatesCount === 0) return <Empty description="No quality gates defined." />;
    return (
      <div>
        {bundle._gates!.map(function(g: Gate, i: number) {
          return (
            <div key={i} className="detail-field" style={{ padding: '8px 0', borderBottom: `1px solid ${color.borderDivider}` }}>
              <span className="detail-field-label">{g.name}</span>
              <span className="detail-field-value"><Tag color={g.isOpen ? 'success' : 'error'}>{g.isOpen ? 'Open' : 'Closed'}</Tag></span>
            </div>
          );
        })}
      </div>
    );
  }

  // ── View: Attachments ───────────────────────────────────────
  function renderAttachments() {
    if (attachCount === 0) return <Empty description="No attachments linked." />;
    return (
      <div>
        {staleCount > 0 ? <Alert type="warning" showIcon style={{ marginBottom: 12, fontSize: 12 }} message={staleCount + ' snapshot' + (staleCount > 1 ? 's' : '') + ' may be outdated'} /> : null}
        {effectiveAttachments.map(function(att: Attachment, i: number) {
          const id: AttachmentIdentifier = att.identifier || {};
          const fname = id.filename || id.name || 'Unnamed';
          const typeLabels: Record<string, string> = { DatasetSnapshotFile: 'Dataset Snapshot', NetAppVolumeSnapshotFile: 'NetApp Volume', FlowArtifact: 'Flow Artifact', ModelVersion: 'Model Version', Report: 'Code' };
          const typeColors: Record<string, string> = { DatasetSnapshotFile: 'blue', Report: 'green', ModelVersion: 'purple', Endpoint: 'orange', FlowArtifact: 'cyan', NetAppVolumeSnapshotFile: 'default' };
          const typeLabel = typeLabels[att.type as string] || (att.type || '').replace(/([A-Z])/g, ' $1').trim();
          const explorerLink = deUrl && isDataExplorerFile(fname) ? buildDataExplorerUrl(deUrl, att) : null;
          const explorerPath = explorerLink ? buildDataExplorerPath(att) : null;
          const ver = id.snapshotVersion;
          const staleness = att._staleness;
          const deIcon = <TableIcon style={{ fontSize: 11 }} />;
          // Version tag rendering
          let versionTag: ReactElement | null = null;
          if (ver != null) {
            if (staleness && staleness.isStale) {
              let timeStr = '';
              if (staleness.latestSnapshotTime) {
                const ts = dayjs(staleness.latestSnapshotTime);
                timeStr = ' (created ' + ts.format('MMM D, YYYY') + ')';
              }
              // A newer version number is only known from local comparison; the
              // live snapshots API reports time, not version, so fall back to a
              // time-based message when staleness was detected remotely.
              const hasNewerVersion = staleness.latestVersion > staleness.currentVersion;
              const tipText = hasNewerVersion
                ? 'Outdated: v' + staleness.currentVersion + ' attached, but v' + staleness.latestVersion + ' is available' + timeStr + '. Source: ' + (staleness.sourceName || 'unknown') + '.'
                : 'Outdated: a newer snapshot is available' + timeStr + '. Source: ' + (staleness.sourceName || 'unknown') + '.';
              versionTag = (
                <Tooltip title={tipText} overlayStyle={{ maxWidth: 340 }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <Tag color="orange" style={{ fontSize: 10, margin: 0 }}>{'v' + ver}</Tag>
                    <span style={{ color: ref.orange[800], fontSize: 13, cursor: 'help' }}>{'⚠'}</span>
                  </span>
                </Tooltip>
              );
            } else if (staleness && !staleness.isStale && staleness.latestVersion > 1) {
              versionTag = (
                <Tooltip title={'Current version (latest known: v' + staleness.latestVersion + ')'}>
                  <Tag color="green" style={{ fontSize: 10, margin: 0 }}>{'v' + ver}</Tag>
                </Tooltip>
              );
            } else {
              versionTag = <Tag style={{ fontSize: 10, margin: 0 }}>{'v' + ver}</Tag>;
            }
          }
          // Metadata line: created date + created by
          const metaParts: Array<string | undefined> = [];
          if (att.createdAt) metaParts.push(dayjs(att.createdAt).format('MMM D, YYYY'));
          if (att.createdBy) metaParts.push(att.createdBy.name || att.createdBy.userName);
          const metaLine = metaParts.length > 0
            ? <div style={{ fontSize: 11, color: '#8F8FA3', marginTop: 2 }}>{metaParts.join(' · ')}</div>
            : null;
          // Deep-link Code (Report-type) attachments back to source on
          // their hosted git provider. Pinned to the commit hash when the
          // attachment carries one (immutable for audit); falls back to
          // branch if commit is missing. Uses the host detected by the
          // backend so GitHub Enterprise / self-hosted GitLab work.
          let githubUrl: string | null = null;
          const gi = gitInfo;
          if (att.type === 'Report' && gi && gi.provider && gi.owner && gi.repo && gi.host && id.filename) {
            const refForBlob = id.commit || id.branch || gi.defaultRef || 'main';
            const path = id.filename.split('/').map(encodeURIComponent).join('/');
            const refEnc = refForBlob.split('/').map(encodeURIComponent).join('/');
            const ownerEnc = encodeURIComponent(gi.owner);
            const repoEnc = encodeURIComponent(gi.repo);
            const hostBase = 'https://' + gi.host;
            if (gi.provider === 'github') {
              // https://{host}/{owner}/{repo}/blob/{ref}/{path}
              githubUrl = hostBase + '/' + ownerEnc + '/' + repoEnc + '/blob/' + refEnc + '/' + path;
            } else if (gi.provider === 'gitlab') {
              // https://{host}/{owner}/{repo}/-/blob/{ref}/{path}
              githubUrl = hostBase + '/' + ownerEnc + '/' + repoEnc + '/-/blob/' + refEnc + '/' + path;
            } else if (gi.provider === 'bitbucket') {
              // https://bitbucket.org/{owner}/{repo}/src/{ref}/{path}
              githubUrl = hostBase + '/' + ownerEnc + '/' + repoEnc + '/src/' + refEnc + '/' + path;
            } else if (gi.provider === 'azuredevops') {
              // https://dev.azure.com/{org}/{project}/_git/{repo}?path=/{path}&version=GC{commit}
              // Domino Azure repos vary; fall back to Domino if we can't
              // reliably build it.
              githubUrl = null;
            }
          }
          return (
            <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '8px 0', borderBottom: `1px solid ${color.borderDivider}` }}>
              <Tag color={typeColors[att.type as string] || 'default'} style={{ fontSize: 10, flexShrink: 0, marginTop: 2 }}>{typeLabel}</Tag>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {explorerLink
                    ? <Tooltip title={'Open in Data Explorer: ' + explorerPath}>
                        <a href={explorerLink} onClick={function(e) { openDataExplorer(explorerLink!, explorerPath, e); }} style={{ fontSize: 13, color: '#0070CC', cursor: 'pointer', fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 4 }}>{deIcon}{fname}</a>
                      </Tooltip>
                    : githubUrl
                      ? <Tooltip title={'Open on ' + (gi!.provider === 'github' ? 'GitHub' : gi!.provider === 'gitlab' ? 'GitLab' : gi!.provider === 'bitbucket' ? 'Bitbucket' : 'source') + ' @ ' + (id.commit ? String(id.commit).slice(0, 8) : (id.branch || gi!.defaultRef || 'main'))}>
                          <a href={githubUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: '#543FDE', fontWeight: 500 }}>{fname}</a>
                        </Tooltip>
                      : dominoUrl
                        ? <a href={dominoUrl} target="_blank" rel="noopener noreferrer" style={{ fontSize: 13, color: '#543FDE', fontWeight: 500 }}>{fname}</a>
                        : <span style={{ fontSize: 13, fontWeight: 500 }}>{fname}</span>}
                  {versionTag}
                </div>
                {metaLine}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // ── View: Evidence (per-stage submitted artifact values) ───
  function renderEvidence() {
    // Only render the full spinner on first load (no data yet). For
    // refreshes, keep prior content visible so the user can see save
    // confirmations land in place.
    if (evidenceLoading && !evidenceData) return <div style={{ textAlign: 'center', padding: 32, color: '#8F8FA3' }}><Spin size="small" /><div style={{ marginTop: 8, fontSize: 12 }}>Loading evidence…</div></div>;
    if (evidenceError && !evidenceData) return <Alert type="error" showIcon message="Failed to load evidence" description={evidenceError} />;
    if (!evidenceData) return null;
    const policy: PolicyOverview = evidenceData.policy || ({} as PolicyOverview);
    const fullBundle = evidenceData.bundle || bundle;
    const evidenceMap: EvidenceMap = evidenceData.evidenceMap || {};
    const stages = (policy.stages || []) as unknown as RichStage[];
    const currentStageName = fullBundle.stage || '';

    if (!stages.length) return <Empty description="Policy has no stages." />;

    // Stage name -> assignee
    const stageAssignees: Record<string, string | null | undefined> = {};
    (fullBundle.stages || []).forEach(function(s: Stage) {
      const n = s.stage && s.stage.name;
      if (n) stageAssignees[n] = s.assignee ? (s.assignee.name || s.assignee.userName) : null;
    });

    // Stage status helper
    let pastCurrent = false;
    const stageStates = stages.map(function(s: RichStage) {
      let isActive = s.name === currentStageName;
      let isDone = !pastCurrent && !isActive;
      if (isActive) pastCurrent = true;
      if (fullBundle.state === 'Complete') { isDone = true; isActive = false; }
      return isDone ? 'done' : isActive ? 'active' : 'pending';
    });

    // Compute required-but-empty artifacts in the CURRENT stage. Domino
    // rejects the transition if any required field is empty, so we
    // pre-check and gray out the action instead of letting the user
    // click and see a 400 response.
    function valueLooksFilled(v: unknown) {
      if (v === null || v === undefined || v === '') return false;
      if (Array.isArray(v) && v.length === 0) return false;
      return true;
    }
    const currentIdx = stages.findIndex(function(s: RichStage) { return s.name === currentStageName; });
    const nextStage = currentIdx >= 0 && currentIdx < stages.length - 1 ? stages[currentIdx + 1] : null;
    const activeStageForCheck = stages[currentIdx];
    const missingRequired: string[] = [];
    if (activeStageForCheck) {
      const collectArts = function(stage: RichStage): StageArtifact[] {
        const out: StageArtifact[] = [];
        (stage.evidenceSet || []).forEach(function(es: EvidenceSet) { (es.artifacts || []).forEach(function(a) { out.push(a); }); });
        (stage.approvals || []).forEach(function(ap) { ((ap.evidence || {}).artifacts || []).forEach(function(a) { out.push(a); }); });
        return out;
      };
      collectArts(activeStageForCheck).forEach(function(a: StageArtifact) {
        if (!a.required) return;
        if (a.artifactType === 'guidance' || a.artifactType === 'policyScriptedCheck') return;
        const ev = evidenceMap[a.id] || {};
        const formVal = evidenceForm[a.id];
        const current = formVal !== undefined ? formVal : ev.value;
        if (!valueLooksFilled(current)) {
          const det = (a.details || {}) as ArtifactDetails;
          missingRequired.push(det.label || det.name || a.id);
        }
      });
    }
    const hasMissing = missingRequired.length > 0;

    // Pick the focused stage. Priority: explicit user click > initialStage
    // prop (e.g. timeline-dot deep-link from the table) > the active stage.
    // Clamp to a valid index in case the bundle's stage count changes.
    const initialStageIdx = initialStage
      ? stages.findIndex(function(s: RichStage) { return s.name === initialStage; })
      : -1;
    const effectiveFocusIdx = focusedStageIdx != null && focusedStageIdx >= 0 && focusedStageIdx < stages.length
      ? focusedStageIdx
      : (initialStageIdx >= 0 ? initialStageIdx : (currentIdx >= 0 ? currentIdx : 0));

    // Trim a "Display Name (handle)" assignee string down to something
    // that fits under a 25%-wide stepper column. Falls back to the raw
    // value when no parens shape is present.
    function shortAssignee(raw: string | null | undefined): string | null {
      if (!raw) return null;
      const m = String(raw).match(/^(.+?)\s*\(([^)]+)\)\s*$/);
      const display = m ? m[1] : raw;
      if (display.length <= 22) return display;
      return display.slice(0, 21) + '…';
    }

    // Stepper. Every dot is click-to-focus. The previous behaviour of
    // click-to-advance-pending-stage moved to the "Advance to next stage"
    // button in the topBar (above) — clicking a dot for a different reason
    // each time was hard to predict.
    const stepper = (
      <div style={{ display: 'flex', alignItems: 'flex-start', padding: '10px 0 14px', borderBottom: '1px solid #E0E0E0', marginBottom: 12, overflowX: 'auto' }}>
        {stages.map(function(stage: RichStage, i: number) {
          const st = stageStates[i];
          const isFocused = i === effectiveFocusIdx;
          // Color language matches the Progress column in the bundles
          // table:  green = done, purple = active, gray = pending.
          const dotBg     = st === 'done' ? '#28A464' : '#FFFFFF';
          const dotBorder = st === 'done' ? '#28A464'
                        : st === 'pending' ? '#E0E0E0'
                        : '#543FDE';
          const dotColor  = st === 'done' ? '#FFFFFF'
                        : st === 'active' ? '#543FDE'
                        : '#8F8FA3';
          // Selected dot gets an extra purple ring around it (distinct from
          // "active" which is what the bundle is currently working on).
          const dotShadow = isFocused
            ? `0 0 0 3px ${color.bgBrand}, 0 0 0 5px ${ref.purple[500]}`
            : (st === 'active' ? '0 0 0 3px rgba(84,63,222,0.15)' : 'none');
          const labelColor = isFocused
            ? '#311EAE'
            : (st === 'done' ? '#28A464'
                : st === 'active' ? '#543FDE'
                : '#8F8FA3');
          const assigneeText = shortAssignee(stageAssignees[stage.name]);
          return (
            <div key={i}
              style={{
                flex: '1 1 0', minWidth: 0,
                display: 'flex', flexDirection: 'column', alignItems: 'center',
                position: 'relative', padding: '0 4px',
                cursor: 'pointer',
              }}
              onClick={function() { setFocusedStageIdx(i); }}
              title={'Show ' + stage.name}>
              {/* Connector line. Starts at this column's center+13 and runs to
                  the next column's center-13 (dot radius 12 + 1px breathing room). */}
              {i < stages.length - 1
                ? <div style={{
                    position: 'absolute',
                    top: 11, height: 2,
                    left: 'calc(50% + 13px)', right: 'calc(-50% + 13px)',
                    background: st === 'done' ? '#28A464'
                             : st === 'active' ? '#543FDE'
                             : '#E0E0E0',
                    zIndex: 0,
                  }} />
                : null}
              <div style={{
                width: 24, height: 24, borderRadius: '50%', boxSizing: 'border-box',
                border: '2px solid ' + dotBorder, background: dotBg, color: dotColor,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                fontSize: 11, fontWeight: 700, lineHeight: 1,
                boxShadow: dotShadow, position: 'relative', zIndex: 1, flexShrink: 0,
                transition: 'transform 0.15s, box-shadow 0.15s',
              }}>
                {st === 'done' ? '✓' : String(i + 1)}
              </div>
              <div style={{ marginTop: 8, fontSize: 11, color: labelColor, fontWeight: isFocused ? 600 : (st === 'pending' ? 400 : 500), textAlign: 'center', lineHeight: 1.25 }}>{stage.name}</div>
              <div style={{ marginTop: 3, fontSize: 10.5, color: '#8F8FA3', textAlign: 'center', lineHeight: 1.2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', fontStyle: assigneeText ? 'normal' : 'italic' }} title={stageAssignees[stage.name] || 'Unassigned'}>
                {assigneeText ? 'Assigned to: ' + assigneeText : 'Unassigned'}
              </div>
            </div>
          );
        })}
      </div>
    );

    // Handlers
    function handleFieldChange(artId: string, value: any) {
      setEvidenceForm(function(prev) { const n = Object.assign({}, prev); n[artId] = value; return n; });
      setEvidenceDirty(function(prev) { const n = Object.assign({}, prev); n[artId] = true; return n; });
      // Auto-save: schedule a debounced save for whatever evidence set
      // this artifact belongs to. Repeat edits to the same set reset
      // the timer so we batch a flurry of keystrokes into one POST.
      const evSetId = artifactToEvSetRef.current[artId];
      if (evSetId) scheduleAutoSave(evSetId);
    }

    function handleSaveEvidenceSet(evSetId: string, artifactIds: string[], opts?: { fromAutoSave?: boolean }) {
      opts = opts || {};
      const content: Record<string, any> = {};
      const savedIds: string[] = [];
      artifactIds.forEach(function(aid: string) {
        if (evidenceDirty[aid]) { content[aid] = evidenceForm[aid]; savedIds.push(aid); }
      });
      if (!Object.keys(content).length) {
        if (!opts.fromAutoSave) message.info('No changes to save');
        return;
      }
      const req = { evidenceId: evSetId, content: content };
      setEvidenceSaving(function(prev) { const n = Object.assign({}, prev); n[evSetId] = true; return n; });
      submitEvidence(bundle.id, req)
        .then(function() {
          // Loud toast only on explicit Save click. Auto-save uses the
          // quieter inline "Saved Xs ago" footer so the user isn't
          // bombarded with notifications while typing.
          if (!opts!.fromAutoSave) {
            notification.success({
              message: '✓ Saved to Domino',
              description: savedIds.length + ' field' + (savedIds.length === 1 ? '' : 's') + ' updated',
              placement: 'topRight', duration: 3,
            });
          }
          // Record save time + flash fields
          setSavedAt(function(prev) { const n = Object.assign({}, prev); n[evSetId] = Date.now(); return n; });
          setFlashSet(function(prev) {
            const n = Object.assign({}, prev);
            savedIds.forEach(function(aid) { n[aid] = true; });
            return n;
          });
          setTimeout(function() {
            setFlashSet(function(prev) {
              const n = Object.assign({}, prev);
              savedIds.forEach(function(aid) { delete n[aid]; });
              return n;
            });
          }, 1700);
          reloadEvidence();
        })
        .catch(function(err: any) {
          notification.error({ message: 'Save failed', description: parseServerError(err.message || String(err)), duration: 8 });
        })
        .then(function() {
          setEvidenceSaving(function(prev) { const n = Object.assign({}, prev); delete n[evSetId]; return n; });
        });
    }

    function handleTransitionStage(toStage: string) {
      Modal.confirm({
        title: 'Advance to "' + toStage + '"?',
        content: <div style={{ fontSize: 12, color: '#65657B' }}>
          {'This will transition the bundle from "' + (fullBundle.stage || 'current') + '" to "' + toStage + '" in Domino.'}</div>,
        okText: 'Advance Stage', cancelText: 'Cancel',
        onOk: function() {
          setTransitioning(true);
          return transitionBundle(bundle.id, { stage: toStage })
            .then(function() {
              notification.success({ message: '✓ Stage advanced', description: 'Now on: ' + toStage, placement: 'topRight', duration: 4 });
              reloadEvidence();
            })
            .catch(function(err: any) {
              notification.error({ message: 'Transition failed', description: parseServerError(err.message || String(err)), duration: 8 });
            })
            .then(function() { setTransitioning(false); });
        },
      });
    }

    // Final-stage action: mark the bundle Complete. PATCHes the bundle
    // state rather than the stage, since there is no next stage to
    // transition to. Confirmation mirrors the transition flow so a
    // misclick on the last stage is still recoverable.
    function handleCompleteBundle() {
      Modal.confirm({
        title: 'Mark bundle as Complete?',
        content: <div style={{ fontSize: 12, color: '#65657B' }}>
          {'This closes out the bundle in Domino. No further evidence edits are expected, but it can be reopened later if needed.'}</div>,
        okText: 'Mark Complete', cancelText: 'Cancel',
        onOk: function() {
          setTransitioning(true);
          return transitionBundle(bundle.id, { state: 'Complete' })
            .then(function() {
              notification.success({ message: '✓ Bundle complete', description: 'Marked Complete in Domino.', placement: 'topRight', duration: 4 });
              reloadEvidence();
            })
            .catch(function(err: any) {
              notification.error({ message: 'Could not mark complete', description: parseServerError(err.message || String(err)), duration: 8 });
            })
            .then(function() { setTransitioning(false); });
        },
      });
    }

    function handleRunCheck(artId: string, evSetId: string, params: Record<string, unknown>) {
      const req = { evidenceId: evSetId, parameters: params };
      setCheckRunning(function(prev) { const n = Object.assign({}, prev); n[artId] = true; return n; });
      runScriptedCheck(bundle.id, artId, req)
        .then(function(resp) {
          message.success('Job started: ' + (resp.jobId ? String(resp.jobId).slice(-8) : 'queued'));
          reloadEvidence();
        })
        .catch(function(err: any) {
          notification.error({ message: 'Run failed', description: parseServerError(err.message || String(err)), duration: 8 });
        })
        .then(function() {
          setCheckRunning(function(prev) { const n = Object.assign({}, prev); delete n[artId]; return n; });
        });
    }

    // Build a Select-style assignee control for a stage. Pulled out of
    // the old Stage Timeline tab so we can render it inside each stage's
    // section header in the Evidence tab.
    function buildAssigneeControl(stageDataFromBundle: Stage | undefined, _currentName: string) {
      const stageId = stageDataFromBundle && (stageDataFromBundle.stageId || (stageDataFromBundle.stage && stageDataFromBundle.stage.id));
      const assignee = stageDataFromBundle && stageDataFromBundle.assignee;
      const assigneeName = assignee ? (assignee.name || assignee.userName) : null;
      const members = projectMembersCache[fullBundle.projectId as string] || [];
      // Float "agent" users to the top of the list so the recommended
      // automation user is one click away. Match the same regex used by
      // the Run Agent gating logic (/\bagent/) against userName + names.
      function looksLikeAgent(m: Member) {
        const hay = ((m.userName || '') + ' ' + (m.firstName || '') + ' ' + (m.lastName || '')).toLowerCase();
        return /\bagent/.test(hay);
      }
      const sortedMembers = members.slice().sort(function(a: Member, b: Member) {
        const ag = looksLikeAgent(a), bg = looksLikeAgent(b);
        if (ag && !bg) return -1;
        if (!ag && bg) return 1;
        return (a.userName || '').localeCompare(b.userName || '');
      });
      const memberOptions: Array<{ value: string; label: string; title?: string }> = sortedMembers.map(function(m: Member) {
        const isAgent = looksLikeAgent(m);
        const displayName = ((m.firstName || '') + ' ' + (m.lastName || '')).trim() || m.userName;
        return {
          value: m.id,
          // Plain-string label so Antd's filter/selected-value rendering
          // works normally. Prefix with the sparkle for agent users so
          // they're visually distinct in the open dropdown too.
          label: (isAgent ? '✨ ' : '') + displayName + ' (' + m.userName + ')',
          title: isAgent ? 'Recommended for automation' : undefined,
        };
      });
      let resolvedAssigneeId = assignee ? assignee.id : undefined;
      if (resolvedAssigneeId && !memberOptions.some(function(o) { return o.value === resolvedAssigneeId; })) {
        const userNameMatch = assigneeName ? members.find(function(m: Member) { return m.userName === assigneeName; }) : null;
        if (userNameMatch) {
          resolvedAssigneeId = userNameMatch.id;
        } else {
          memberOptions.unshift({ label: assigneeName || ('Unknown (' + (resolvedAssigneeId || '?') + ')'), value: resolvedAssigneeId });
        }
      }
      return (
        <Select
          size="small" placeholder="Assign..." value={resolvedAssigneeId || undefined}
          style={{ minWidth: 150, fontSize: 11 }} showSearch allowClear options={memberOptions}
          onChange={function(userId?: string) {
            if (!stageId) { message.error('Missing stage ID'); return; }
            const memberObj = userId ? members.find(function(m: Member) { return m.id === userId; }) : null;
            reassignStage(bundle.id, stageId, { assignee: userId ? { id: userId, userName: memberObj ? memberObj.userName : undefined, name: memberObj ? memberObj.userName : undefined } : null })
              .then(function(resp) {
                if (resp && resp.verified === false) {
                  notification.warning({ message: 'Assignment may not have saved', description: 'Domino read-back did not match. Refresh to see current state.', duration: 8 });
                } else {
                  message.success('Stage reassigned');
                }
                reloadEvidence();
              })
              .catch(function(err: any) {
                notification.error({ message: 'Reassignment failed', description: parseServerError(err.message || String(err)), duration: 8 });
              });
          }}
          optionFilterProp="label"
        />
      );
    }

    // Wire up the auto-save handler ref. handleSaveEvidenceSet is
    // captured per-render so it closes over the latest evidenceForm /
    // evidenceDirty state. The auto-save timer reads this ref so it
    // never fires against a stale snapshot. We need the artifactIds for
    // each evidence set, which we collect in the sections walk below;
    // for the auto-save path we just need the evidenceSetId and let
    // the handler infer dirty fields from current state.
    const savableIdsByEvSet: Record<string, string[]> = {};

    autoSaveHandlerRef.current = function(evSetId: string) {
      const ids = savableIdsByEvSet[evSetId] || [];
      handleSaveEvidenceSet(evSetId, ids, { fromAutoSave: true });
    };

    // Per-stage sections
    const sections = stages.map(function(stage: RichStage, idx: number) {
      const st = stageStates[idx];
      const statusLabel = st === 'done' ? 'Complete' : st === 'active' ? 'Active' : 'Pending';
      // ACTIVE pill matches Domino purple so the colour is consistent
      // with the active stepper dot (was blue, which read as a different
      // state at a glance).
      const statusColor = st === 'done'
        ? { bg: ref.green[100], fg: color.textSuccess }
        : st === 'active'
          ? { bg: color.bgBrand, fg: color.accentPurpleText }
          : { bg: ref.neutralLight[300], fg: color.textSecondary };
      const assignee = stageAssignees[stage.name];
      const bundleStageData = (fullBundle.stages || []).find(function(s: Stage) { return s.stage && s.stage.name === stage.name; });
      const assigneeNode = buildAssigneeControl(bundleStageData, stage.name);
      const canEdit = st === 'active' || st === 'done';

      // Required-field progress for this stage header. Counts required
      // input artifacts across this stage's evidence sets and approvals,
      // reports how many are currently filled. Lets the user see "2 / 5
      // required" without expanding the section.
      let stageRequired = 0;
      let stageRequiredFilled = 0;
      (function() {
        const artsForStage: StageArtifact[] = [];
        (stage.evidenceSet || []).forEach(function(es: EvidenceSet) { (es.artifacts || []).forEach(function(a) { artsForStage.push(a); }); });
        (stage.approvals || []).forEach(function(ap) { ((ap.evidence || {}).artifacts || []).forEach(function(a) { artsForStage.push(a); }); });
        artsForStage.forEach(function(a: StageArtifact) {
          if (!a.required) return;
          if (a.artifactType !== 'input') return;
          stageRequired++;
          const ev = evidenceMap[a.id] || {};
          const formVal = evidenceForm[a.id];
          const v = formVal !== undefined ? formVal : ev.value;
          if (valueLooksFilled(v)) stageRequiredFilled++;
        });
      })();

      // Run Agent is gated on the stage being assigned to a user whose
      // username or display name contains "agent". Anyone else clicking
      // would kick off a job under the wrong identity, so we hard-disable
      // the button and surface a tooltip explaining the rule.
      const assigneeObj = bundleStageData && bundleStageData.assignee;
      const assigneeIdentity = assigneeObj
        ? ((assigneeObj.userName || '') + ' ' + (assigneeObj.name || '')).toLowerCase()
        : '';
      const agentAssigned = /\bagent/.test(assigneeIdentity);
      const runDisabledReason = !agentAssigned
        ? (assigneeObj
            ? 'Assign a user with "agent" in their name to run automation for this stage.'
            : 'Assign an agent user to this stage to run automation.')
        : null;

      // Collect all guidance text for this stage so we can surface it
      // behind a single "ⓘ Stage instructions" link in the header
      // instead of rendering each banner inline. Walks both evidence
      // sets and approval evidence.
      const stageGuidance: string[] = [];
      (stage.evidenceSet || []).forEach(function(es: EvidenceSet) {
        (es.artifacts || []).forEach(function(a) {
          const det = (a.details || {}) as ArtifactDetails;
          if (a.artifactType === 'guidance' && a.details && det.text) {
            stageGuidance.push(det.text);
          }
        });
      });
      (stage.approvals || []).forEach(function(ap) {
        ((ap.evidence || {}).artifacts || []).forEach(function(a) {
          const det = (a.details || {}) as ArtifactDetails;
          if (a.artifactType === 'guidance' && a.details && det.text) {
            stageGuidance.push(det.text);
          }
        });
      });

      // Walk each evidence set separately. Approval blocks
      // (stage.approvals[].evidence) carry the same shape as evidence
      // sets but live under a different key, so we merge them in here -
      // otherwise approval-only stages like Study Lead Verification
      // would render "No evidence fields configured" even though the
      // required count knew about them.
      const allEvidenceSets: EvidenceSet[] = (stage.evidenceSet || []).slice();
      (stage.approvals || []).forEach(function(ap) {
        if (ap && ap.evidence && ap.evidence.id) allEvidenceSets.push(ap.evidence);
      });
      let sectionContent: ReactNode[] = [];
      allEvidenceSets.forEach(function(es: EvidenceSet, esIdx: number) {
        const arts = (es.artifacts || []) as StageArtifact[];  // include guidance (rendered as banners)
        if (!arts.length) return;
        const esId = es.id as string;
        const savableIds = arts.filter(function(a: StageArtifact) { return a.artifactType === 'input'; }).map(function(a: StageArtifact) { return a.id; });
        // Record artifact -> evidence-set mapping so the auto-save
        // scheduler called from handleFieldChange knows which set to POST.
        savableIds.forEach(function(aid: string) { artifactToEvSetRef.current[aid] = esId; });
        // Stash for the auto-save handler captured above this loop.
        savableIdsByEvSet[esId] = savableIds;
        const dirtyCount = savableIds.filter(function(aid: string) { return evidenceDirty[aid]; }).length;

        // Walk artifacts sequentially. Inputs that immediately follow a
        // policyScriptedCheck AND are flagged agent-populated get grouped
        // into a visually-indented "Agent outputs" container so it's clear
        // they belong to the check above. The grouping stops as soon as a
        // non-agent input, guidance, or another scripted check appears.
        function renderInputEl(art: StageArtifact): ReactElement {
          const ev = evidenceMap[art.id] || {};
          const current = evidenceForm[art.id] != null ? evidenceForm[art.id] : ev.value;
          const det = (art.details || {}) as ArtifactDetails;
          if (!canEdit) {
            return (
              <div key={art.id} style={{ padding: '10px 4px', borderBottom: `1px solid ${color.borderDivider}` }}>
                <div style={{ fontSize: 12, fontWeight: 500, color: '#65657B', marginBottom: 4 }}>
                  {det.label || det.name}
                  {art.required ? <span style={{ color: '#C20A29', marginLeft: 3 }} title="Required">*</span> : null}
                </div>
                {current != null && current !== ''
                  ? <div style={{ fontSize: 12, color: '#2E2E38', whiteSpace: 'pre-wrap' }}>{Array.isArray(current) ? current.join(', ') : String(current)}</div>
                  : <div style={{ fontSize: 12, color: color.textDisabled, fontStyle: 'italic' }}>Not yet submitted</div>}
              </div>
            );
          }
          return (
            <EvidenceField
              key={art.id} artifact={art} value={current}
              submittedAt={ev.submittedAt} submittedBy={ev.submittedBy}
              flash={!!flashSet[art.id]}
              onChange={function(v: any) { handleFieldChange(art.id, v); }}
            />
          );
        }

        const fieldEls: ReactNode[] = [];
        let pendingAgentOutputs: ReactNode[] = [];   // collect EvidenceField elements for current cluster
        let currentCheckLabel: string | null = null;    // label of the scripted check whose outputs we are collecting

        function flushAgentOutputs() {
          if (!pendingAgentOutputs.length) return;
          const label = currentCheckLabel || 'Agent';
          fieldEls.push(
            <div
              key={'agentout-' + fieldEls.length}
              style={{
                marginLeft: 18,
                paddingLeft: 14,
                borderLeft: `3px solid ${color.borderBrand}`,
                marginBottom: 8,
                background: 'linear-gradient(90deg, rgba(84,63,222,0.025), transparent 90%)',
                borderRadius: '0 4px 4px 0',
              }}
            >
              <div style={{ fontSize: 10, fontWeight: 600, color: color.accentPurple, textTransform: 'uppercase', letterSpacing: '0.05em', padding: '6px 0 2px' }}>
                {'↳ Outputs from ' + label}
              </div>
              {pendingAgentOutputs}
            </div>
          );
          pendingAgentOutputs = [];
          currentCheckLabel = null;
        }

        arts.forEach(function(art: StageArtifact) {
          const ev = evidenceMap[art.id] || {};
          if (art.artifactType === 'guidance') {
            // Guidance no longer renders inline. Collected at the stage
            // level and surfaced through "ⓘ Stage instructions" in the
            // stage header on demand.
            flushAgentOutputs();
            return;
          }
          if (art.artifactType === 'policyScriptedCheck') {
            flushAgentOutputs();
            fieldEls.push(
              <ScriptedCheckRow
                key={art.id} artifact={art} evidence={ev} fullBundle={fullBundle}
                running={!!checkRunning[art.id]}
                canRun={canEdit && agentAssigned}
                disabledReason={canEdit ? (runDisabledReason || undefined) : undefined}
                onRun={function(params: Record<string, unknown>) { handleRunCheck(art.id, esId, params); }}
                onJobFinished={function(info: { jobId?: string; status?: string }) {
                  notification.success({
                    message: info.status === 'Succeeded' ? '✨ Agent finished' : 'Agent run finished',
                    description: 'Status: ' + info.status + '. Reloading evidence.',
                    placement: 'topRight', duration: 4,
                  });
                  reloadEvidence();
                }}
              />
            );
            const cdet = (art.details || {}) as ArtifactDetails;
            currentCheckLabel = (art.details && (cdet.label || cdet.name)) || 'Agent';
            return;
          }
          // input artifact
          if (currentCheckLabel && isAgentPopulated(art)) {
            pendingAgentOutputs.push(renderInputEl(art));
          } else {
            flushAgentOutputs();
            fieldEls.push(renderInputEl(art));
          }
        });
        flushAgentOutputs();

        // Save state footer. With auto-save in place, the Save button is
        // gone; we just surface the current state passively so the user
        // can see that their edits are being persisted.
        //   - "Saving..." while the POST is in flight
        //   - dirty pending: "Unsaved... auto-saving"
        //   - just saved: "✓ Saved Xs ago"
        const savedTs = savedAt[esId];
        const isSaving = !!evidenceSaving[esId];
        let saveFooter: ReactNode = null;
        if (canEdit) {
          if (isSaving) {
            saveFooter = (
              <span style={{ fontSize: 11, color: '#65657B', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Spin size="small" />
                <span>Saving...</span>
              </span>
            );
          } else if (dirtyCount > 0) {
            saveFooter = (
              <span style={{ fontSize: 11, color: '#65657B', fontStyle: 'italic' }}>
                {dirtyCount + ' unsaved change' + (dirtyCount === 1 ? '' : 's') + '. Auto-saving...'}</span>
            );
          } else if (savedTs) {
            saveFooter = (
              <span style={{ fontSize: 11, color: '#28A464', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <span>✓</span>
                <span>{'Saved ' + dayjs(savedTs).fromNow()}</span>
              </span>
            );
          }
        }

        sectionContent.push(
          <div key={esId || esIdx} style={{ marginBottom: 8 }}>
            {fieldEls}
            {saveFooter
              ? <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', marginTop: 8, minHeight: 18 }}>{saveFooter}</div>
              : null}
          </div>
        );
      });

      if (!sectionContent.length) {
        sectionContent = [<div key="empty" style={{ fontSize: 12, color: color.textDisabled, fontStyle: 'italic', padding: '8px 0' }}>No evidence fields configured for this stage.</div>];
      }

      return (
        <EvidenceStageSection
          // Include the current stage name in the key so that when the
          // bundle transitions to a new stage, every section remounts and
          // picks up its new defaultOpen (only the new active stage opens).
          // Normal refreshes do not change currentStageName, so user toggle
          // state is preserved between saves.
          key={currentStageName + '|' + (initialStage || '') + ':' + idx}
          stageName={stage.name}
          statusLabel={statusLabel}
          statusColor={statusColor}
          assignee={assignee}
          assigneeNode={assigneeNode}
          requiredFilled={stageRequiredFilled}
          requiredTotal={stageRequired}
          guidance={stageGuidance}
          // Always open: we now render only the focused stage, so there's
          // no reason to start it collapsed. The chevron remains as an
          // escape hatch if the user wants to temporarily hide the form.
          defaultOpen={true}
        >{sectionContent}</EvidenceStageSection>
      );
    });

    // (hasMissing + missingRequired + nextStage computed above the stepper)

    const topBar = (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8 }}>
        <div style={{ fontSize: 11, color: '#65657B' }}>
          {fullBundle.stage
            ? <Fragment>
                {'Current stage: '}
                <strong style={{ color: '#2E2E38' }}>{fullBundle.stage}</strong>
              </Fragment>
            : null}
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <Button size="small" onClick={function() { reloadEvidence(); }}>⟳ Refresh</Button>
          {/* Two cases for the primary action:
                - There is a next stage  -> "Advance to next stage"
                - Final stage, bundle still Active -> "Mark as Complete"
                - Bundle already Complete -> nothing */}
          {fullBundle.state === 'Complete'
            ? null
            : nextStage
              ? <Tooltip
                  title={hasMissing
                    ? <div>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>Required fields not yet completed:</div>
                        <ul style={{ margin: 0, paddingLeft: 16 }}>
                          {missingRequired.slice(0, 8).map(function(m: string, i: number) { return <li key={i}>{m}</li>; })}
                          {missingRequired.length > 8 ? <li>{'and ' + (missingRequired.length - 8) + ' more'}</li> : null}
                        </ul>
                      </div>
                    : 'Advance the bundle to ' + nextStage.name}
                  placement="bottomRight" overlayStyle={{ maxWidth: 320 }}
                >
                  <span style={{ display: 'inline-block' }}>
                    <Button
                      size="small" type="primary" loading={transitioning}
                      disabled={hasMissing}
                      onClick={function() { handleTransitionStage(nextStage.name); }}
                    >Advance to next stage</Button>
                  </span>
                </Tooltip>
              : <Tooltip
                  title={hasMissing
                    ? <div>
                        <div style={{ fontWeight: 600, marginBottom: 4 }}>Required fields not yet completed:</div>
                        <ul style={{ margin: 0, paddingLeft: 16 }}>
                          {missingRequired.slice(0, 8).map(function(m: string, i: number) { return <li key={i}>{m}</li>; })}
                          {missingRequired.length > 8 ? <li>{'and ' + (missingRequired.length - 8) + ' more'}</li> : null}
                        </ul>
                      </div>
                    : 'Close out the bundle. Marks it Complete in Domino.'}
                  placement="bottomRight" overlayStyle={{ maxWidth: 320 }}
                >
                  <span style={{ display: 'inline-block' }}>
                    <Button
                      size="small" type="primary" loading={transitioning}
                      disabled={hasMissing}
                      onClick={handleCompleteBundle}
                    >✓ Mark as Complete</Button>
                  </span>
                </Tooltip>}
        </div>
      </div>
    );
    // (Per-scripted-check Run Agent buttons live on each row. The earlier
    // global "Assign to Agent" banner above the stepper was misleading
    // because it only ran the FIRST scripted check in the stage even when
    // the stage had multiple agents. Removed in favour of the row-level
    // buttons which are unambiguously scoped.)

    // Keep the old name for diff compatibility (refresh button is now in topBar)
    const refreshBtn = topBar;

    // Render only the focused stage. Auto-save still works because the
    // mapping artifactToEvSetRef is populated when its EvidenceStageSection
    // renders; unfocused stages just don't render until the user picks them.
    const focusedSection = sections[effectiveFocusIdx] || null;
    // Stick the topBar + stepper to the top of the Ant Drawer body so the
    // stage selector stays visible while the user scrolls the focused
    // stage's form. Background + negative top margin cancel the body's
    // built-in padding so the sticky element actually reaches the edge.
    const stickyHeader = (
      <div
        style={{
          position: 'sticky', top: -24, zIndex: 5, background: '#FFFFFF',
          paddingTop: 24, marginTop: -24, marginLeft: -24, marginRight: -24,
          paddingLeft: 24, paddingRight: 24,
        }}
      >{refreshBtn}{stepper}</div>
    );
    return <div>{stickyHeader}{focusedSection}</div>;
  }

  // ── Render active view ──────────────────────────────────────
  function renderActiveView() {
    switch (activeView) {
      case 'evidence': return renderEvidence();
      case 'overview': return renderOverview();
      case 'findings': return renderFindings();
      case 'approvals': return renderApprovals();
      case 'gates': return renderGates();
      case 'attachments': return renderAttachments();
      default: return renderEvidence();
    }
  }

  return (
    <Drawer
      title={<div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        <span>{bundle.name}</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <Tag color={stateColor(bundle.state)} style={{ fontSize: 11, margin: 0 }}>{bundle.state}</Tag>
          <span style={{ fontSize: 12, color: '#8F8FA3', fontWeight: 400 }}>{bundle.projectName || ''}</span>
        </div>
      </div>}
      open={visible}
      // Guard against accidental closes when there are unsaved evidence
      // edits. Confirm before discarding.
      onClose={function() {
        const dirtyKeys = Object.keys(evidenceDirty || {}).filter(function(k: string) { return evidenceDirty[k]; });
        if (dirtyKeys.length === 0) { onClose(); return; }
        Modal.confirm({
          title: 'Discard unsaved changes?',
          content: <div style={{ fontSize: 12, color: '#65657B' }}>
            {'You have ' + dirtyKeys.length + ' unsaved field' + (dirtyKeys.length === 1 ? '' : 's') + ' on this bundle. Closing will lose them.'}</div>,
          okText: 'Discard and close', okButtonProps: { danger: true },
          cancelText: 'Keep editing',
          onOk: function() { onClose(); },
        });
      }}
      width={drawerWidth}
      styles={{ body: { padding: 0, display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' } }}
      extra={dominoUrl
        ? <Button type="primary" size="small" onClick={function() { window.open(dominoUrl, '_blank'); }}>{'↗ View in Domino'}</Button>
        : null}
    >
      {/* Drag-to-resize handle. Sits on the left edge of the drawer body and
          widens the drawer when dragged left. Double-click to reset to 560.
          Three faint dots in the middle hint at affordance without being
          loud; opacity boosts on hover. */}
      <div
        onMouseDown={onResizeStart}
        onDoubleClick={onResizeDoubleClick}
        title="Drag to resize (double-click to reset)"
        style={{
          position: 'absolute', left: 0, top: 0, bottom: 0, width: 8,
          cursor: 'ew-resize', zIndex: 100,
          background: 'transparent',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        onMouseEnter={function(e: ReactMouseEvent<HTMLDivElement>) {
          e.currentTarget.style.background = 'rgba(84,63,222,0.18)';
          const dots = e.currentTarget.querySelector('div');
          if (dots) dots.style.opacity = '1';
        }}
        onMouseLeave={function(e: ReactMouseEvent<HTMLDivElement>) {
          e.currentTarget.style.background = 'transparent';
          const dots = e.currentTarget.querySelector('div');
          if (dots) dots.style.opacity = '0.25';
        }}
      >
        <div
          style={{
            display: 'flex', flexDirection: 'column', gap: 3,
            opacity: 0.25, transition: 'opacity 0.15s ease-out',
            pointerEvents: 'none',
          }}
        >
          <span style={{ width: 3, height: 3, borderRadius: '50%', background: '#543FDE' }} />
          <span style={{ width: 3, height: 3, borderRadius: '50%', background: '#543FDE' }} />
          <span style={{ width: 3, height: 3, borderRadius: '50%', background: '#543FDE' }} />
        </div>
      </div>
      {/* View selector tabs */}
      <div style={{ borderBottom: '1px solid #E0E0E0', flexShrink: 0 }}>
        <Tabs
          activeKey={activeView}
          onChange={function(key: string) { setActiveView(key); }}
          size="small"
          style={{ margin: '0 24px' }}
          items={viewOptions.map(function(opt) {
            return { key: opt.value, label: opt.label };
          })}
        />
      </div>
      {/* Active view content */}
      <div style={{ padding: '16px 24px', flex: 1, overflow: 'auto' }}>
        {renderActiveView()}
      </div>
    </Drawer>
  );
}

export default DetailDrawer;
