import { useState, useEffect, useMemo } from 'react';
import { Button, Table, Tag, Tooltip, Select, Input, Dropdown, Skeleton, message, notification } from 'antd';
import type { TableColumnsType } from 'antd';
import {
  DownloadOutlined as DownloadOutlinedIcon,
  EllipsisOutlined as EllipsisOutlinedIcon,
  PaperClipOutlined as PaperClipOutlinedIcon,
  SearchOutlined as SearchOutlinedIcon,
  UploadOutlined as UploadOutlinedIcon,
} from '@ant-design/icons';
import Highcharts from 'highcharts';

import { reassignStage } from '../api/clients/governance';
import { useScopeStore } from '../store/scopeStore';
import { DEFAULT_TERMS } from '../constants';
import { color, ref } from '../theme';
import { capFirst, parseServerError } from '../utils/format';
import { countStaleAttachments } from '../utils/staleness';
import { stateColor } from '../utils/status';
import { getBundleProgress, deriveBundleStageIndex } from '../utils/bundle';

import ColumnVisibilityDropdown from '../components/ColumnVisibilityDropdown';
import StatCard from '../components/StatCard';
import EmptyState from '../components/EmptyState';
import StagePipeline from '../components/StagePipeline';
import StatusFlags from '../components/StatusFlags';
import BulkActionBar from '../components/BulkActionBar';
import FindingsDrawer from '../components/FindingsDrawer';
import CSVUploadDrawer from '../components/CSVUploadDrawer';
import ResizableHeaderCell from '../components/ResizableHeaderCell';

import type {
  Bundle,
  Terms,
  PolicyOverview,
  Project,
  UserRef,
  Member,
  ProjectMembersCache,
  Stage,
  SelectOption,
} from '../types/domino';

// @ant-design/icons 5.2 typings against @types/react 18.3 mark pointer-capture
// handlers as required; re-type as props-less components for JSX usage.
const DownloadOutlined = DownloadOutlinedIcon as unknown as React.ComponentType<{ style?: React.CSSProperties }>;
const EllipsisOutlined = EllipsisOutlinedIcon as unknown as React.ComponentType<{ style?: React.CSSProperties }>;
const PaperClipOutlined = PaperClipOutlinedIcon as unknown as React.ComponentType<{ style?: React.CSSProperties }>;
const SearchOutlined = SearchOutlinedIcon as unknown as React.ComponentType<{ style?: React.CSSProperties }>;
const UploadOutlined = UploadOutlinedIcon as unknown as React.ComponentType<{ style?: React.CSSProperties }>;

interface QCTrackerPageProps {
  bundles: Bundle[];
  loading?: boolean;
  terms?: Terms;
  onSelectBundle?: (bundle: Bundle, view?: string | { view?: string; stage?: string }) => void;
  selectedBundle?: Bundle | null;
  connected?: boolean;
  policies?: PolicyOverview[];
  projects?: Project[];
  onRefresh?: () => void;
  debugMode?: boolean;
  enriching?: boolean;
  currentUser?: UserRef | null;
  projectMembersCache?: ProjectMembersCache;
  dataExplorerUrl?: string | null;
  filterBar?: React.ReactElement | null;
  savedViewsNode?: React.ReactNode;
  saveViewBtn?: React.ReactNode;
}

function QCTrackerPage(props: QCTrackerPageProps) {
  const bundles = props.bundles;
  const loading = props.loading;
  const terms = props.terms || DEFAULT_TERMS;
  const onSelectBundle = props.onSelectBundle;
  const selectedBundle = props.selectedBundle;
  const B = terms.bundle;
  const P = terms.policy;
  const connected = props.connected;
  const policies = props.policies || [];
  const projects = props.projects || [];
  const onRefresh = props.onRefresh;
  const debugMode = props.debugMode || false;

  // Force re-render counter (used after inline reassignment)
  const _rerender = useState<number>(0); const setRerenderKey = _rerender[1];

  // CSV upload state
  const _csv1 = useState<boolean>(false); const csvDrawerOpen = _csv1[0]; const setCsvDrawerOpen = _csv1[1];

  // Status report loading state
  const _rl = useState<boolean>(false); const reportLoading = _rl[0]; const setReportLoading = _rl[1];

  // Filter state
  const _fs1 = useState<string>(''); const searchText = _fs1[0]; const setSearchText = _fs1[1];
  const _fs2 = useState<string[]>([]); const filterPolicies = _fs2[0]; const setFilterPolicies = _fs2[1];
  const _fs3 = useState<string | null>(null); const filterState = _fs3[0]; const setFilterState = _fs3[1];
  const _fs4 = useState<string | null>(null); const filterAssignee = _fs4[0]; const setFilterAssignee = _fs4[1];
  const _fs5 = useState<string[]>([]); const filterFlags = _fs5[0]; const setFilterFlags = _fs5[1];
  const _fs8 = useState<string | null>(null); const filterStage = _fs8[0]; const setFilterStage = _fs8[1];
  const _fs6 = useState<string[]>([]); const selectedRowKeys = _fs6[0]; const setSelectedRowKeys = _fs6[1];
  // Findings & attachments drawer state
  const _fd1 = useState<boolean>(false); const findingsDrawerOpen = _fd1[0]; const setFindingsDrawerOpen = _fd1[1];
  const _fd2 = useState<Bundle | null>(null); const findingsDrawerBundle = _fd2[0]; const setFindingsDrawerBundle = _fd2[1];
  // Column widths state (resizable)
  const _cw = useState<Record<string, number>>({}); const colWidths = _cw[0]; const setColWidths = _cw[1];
  // Column visibility lives in the scope store so saved views can persist it.
  const hiddenCols = useScopeStore(function (s) { return s.hiddenCols; });
  const setHiddenCols = useScopeStore(function (s) { return s.setHiddenCols; });
  // Per-stage assignee columns: hidden by default; track which ones the user has turned on
  const shownStageCols = useScopeStore(function (s) { return s.shownStageCols; });
  const setShownStageCols = useScopeStore(function (s) { return s.setShownStageCols; });

  // Derive filter options from scoped bundles (project/tag scope handled at App level)
  const policyOptions = useMemo(function() {
    const names: Record<string, boolean> = {};
    bundles.forEach(function(b: Bundle) { if (b.policyName) names[b.policyName] = true; });
    return Object.keys(names).sort();
  }, [bundles]);

  const projectOptions = useMemo(function() {
    const names: Record<string, boolean> = {};
    bundles.forEach(function(b: Bundle) { if (b.projectName) names[b.projectName] = true; });
    return Object.keys(names).sort();
  }, [bundles]);

  // Project objects for CSV upload (id + name)
  const projectObjects = useMemo(function() {
    const map: Record<string, Project> = {};
    // Seed from live API projects list so projects with zero deliverables are still resolvable
    // (e.g. CSV import name lookup). Without this, the CSV importer can only find projects
    // that already have at least one bundle.
    (projects || []).forEach(function(p: Project) {
      if (p && p.id) map[p.id] = { id: p.id, name: p.name || p.id };
    });
    bundles.forEach(function(b: Bundle) {
      if (b.projectId && !map[b.projectId]) map[b.projectId] = { id: b.projectId, name: b.projectName || b.projectId };
    });
    return Object.values(map);
  }, [bundles, projects]);

  const assigneeOptions = useMemo(function() {
    const names: Record<string, boolean> = {};
    bundles.forEach(function(b: Bundle) {
      if (b.stageAssignee && b.stageAssignee.name) names[b.stageAssignee.name] = true;
    });
    return Object.keys(names).sort();
  }, [bundles]);

  // Unique current-stage names for column filter
  const allStageNames = useMemo(function() {
    const names: Record<string, boolean> = {};
    bundles.forEach(function(b: Bundle) { if (b.stage) names[b.stage] = true; });
    return Object.keys(names).sort();
  }, [bundles]);

  // Max stage count across all bundles (for positional Stage 1, Stage 2, … columns)
  const maxStageCount = useMemo(function() {
    let max = 0;
    bundles.forEach(function(b: Bundle) {
      if (b.stages && b.stages.length > max) max = b.stages.length;
    });
    return max;
  }, [bundles]);

  // Apply local filters (project/tag scope now handled at App level)
  const filtered = useMemo(function() {
    return bundles.filter(function(b: Bundle) {
      if (searchText) {
        const q = searchText.toLowerCase();
        const match = (b.name || '').toLowerCase().indexOf(q) >= 0
          || (b.projectName || '').toLowerCase().indexOf(q) >= 0
          || (b.policyName || '').toLowerCase().indexOf(q) >= 0
          || (b.stage || '').toLowerCase().indexOf(q) >= 0
          || (b.state || '').toLowerCase().indexOf(q) >= 0
          || (b.stageAssignee && b.stageAssignee.name || '').toLowerCase().indexOf(q) >= 0
          || (b.stages && b.stages.some(function(s: Stage) {
               const an = s.assignee && (s.assignee.name || s.assignee.userName) || '';
               return an.toLowerCase().indexOf(q) >= 0;
             }))
          || (b._attachments || []).some(function(att) {
               const fname = att.identifier && att.identifier.filename || '';
               const aname = att.identifier && att.identifier.name || '';
               return fname.toLowerCase().indexOf(q) >= 0 || aname.toLowerCase().indexOf(q) >= 0;
             });
        if (!match) return false;
      }
      if (filterPolicies.length > 0 && (b.policyName == null || filterPolicies.indexOf(b.policyName) < 0)) return false;
      if (filterState && b.state !== filterState) return false;
      if (filterStage && (b.stage || '') !== filterStage) return false;
      if (filterAssignee) {
        const name = b.stageAssignee && b.stageAssignee.name;
        if (filterAssignee === '__unassigned__') { if (name) return false; }
        else { if (name !== filterAssignee) return false; }
      }
      if (filterFlags.indexOf('open_findings') >= 0) {
        const hasOpen = b._findings && b._findings.some(function(f) { return f.status !== 'Done' && f.status !== 'WontDo'; });
        if (!hasOpen) return false;
      }
      if (filterFlags.indexOf('unassigned') >= 0) {
        if (b.stageAssignee && b.stageAssignee.name) return false;
      }
      return true;
    });
  }, [bundles, searchText, filterPolicies, filterState, filterAssignee, filterFlags, filterStage]);

  // Track which filtered rows matched via a hidden per-stage assignee (for the search indicator)
  const hiddenStageMatchIds = useMemo(function() {
    if (!searchText) return {} as Record<string, string[]>;
    const q = searchText.toLowerCase();
    const result: Record<string, string[]> = {};
    filtered.forEach(function(b: Bundle) {
      if (!b.stages) return;
      b.stages.forEach(function(s: Stage, idx: number) {
        const sName = s.stage && s.stage.name;
        const an = (s.assignee && (s.assignee.name || s.assignee.userName)) || '';
        if (sName && an.toLowerCase().indexOf(q) >= 0) {
          const colKey = 'sa_' + (idx + 1);
          if (shownStageCols.indexOf(colKey) < 0) {
            const id = (b.id || b.name) as string;
            result[id] = (result[id] || []).concat('Stage ' + (idx + 1) + ' (' + sName + ')');
          }
        }
      });
    });
    return result;
  }, [filtered, searchText, shownStageCols]);

  // Stats (computed from all bundles, not filtered -so stat cards show true totals)
  const stats = useMemo(function() {
    let openFindings = 0; let totalFindings = 0; let unassigned = 0; let complete = 0; let archived = 0; let assignedToMe = 0;
    const myName = props.currentUser && props.currentUser.userName;
    bundles.forEach(function(b: Bundle) {
      if (b.state === 'Complete') complete++;
      if (b.state === 'Archived') archived++;
      if (!b.stageAssignee || !b.stageAssignee.name) unassigned++;
      if (myName && b.stageAssignee && b.stageAssignee.name === myName) assignedToMe++;
      if (b._findings) {
        totalFindings += b._findings.length;
        if (b._findings.some(function(f) { return f.status !== 'Done' && f.status !== 'WontDo'; })) openFindings++;
      }
    });
    const active = bundles.length - complete - archived;
    return { total: bundles.length, openFindings: openFindings, totalFindings: totalFindings, unassigned: unassigned, complete: complete, active: active, archived: archived, assignedToMe: assignedToMe };
  }, [bundles]);


  // Track which stat card is highlighted (for toggle behavior)
  const _sc = useState<string | null>(null); const activeStatCard = _sc[0]; const setActiveStatCard = _sc[1];

  function clearFilters() {
    setSearchText(''); setFilterPolicies([]); setFilterState(null); setFilterAssignee(null); setFilterFlags([]); setFilterStage(null);
    setActiveStatCard(null);
  }

  function exportStatusReport() {
    const visibleBundles = filtered;
    if (!visibleBundles.length) return;
    const firstBundle = visibleBundles[0];
    const projectNames: Record<string, boolean> = {};
    visibleBundles.forEach(function(b: Bundle) { if (b.projectName) projectNames[b.projectName] = true; });
    const projectList = Object.keys(projectNames);
    const projectName = projectList.length === 1 ? projectList[0] : (firstBundle.projectName || 'Project');
    const membersCache = props.projectMembersCache || {};

    // Who generated this
    const cu: UserRef = props.currentUser || ({} as UserRef);
    const nameParts: string[] = [];
    if (cu.firstName) nameParts.push(cu.firstName);
    if (cu.lastName) nameParts.push(cu.lastName);
    const displayName = nameParts.join(' ').trim() || cu.userName || 'Unknown user';
    const emailPart = cu.email ? ' <' + cu.email + '>' : (cu.userName && cu.userName.indexOf('@') >= 0 ? ' <' + cu.userName + '>' : '');
    const generatedBy = displayName + emailPart;

    // Active filter summary
    const filterBits: string[] = [];
    if (searchText) filterBits.push('Search: "' + searchText + '"');
    if (filterPolicies && filterPolicies.length) filterBits.push('Policies: ' + filterPolicies.join(', '));
    if (filterState) filterBits.push('State: ' + filterState);
    if (filterStage) filterBits.push('Stage: ' + filterStage);
    if (filterAssignee) filterBits.push('Assignee: ' + (filterAssignee === '__unassigned__' ? 'Unassigned' : filterAssignee));
    if (filterFlags && filterFlags.length) filterBits.push('Flags: ' + filterFlags.join(', '));
    if (activeStatCard) filterBits.push('Quick filter: ' + activeStatCard);
    const filtersSummary = filterBits.length ? filterBits.join('  •  ') : '';

    // Scope label
    let scope;
    if (projectList.length > 1) scope = projectList.length + ' projects: ' + projectList.join(', ');
    else scope = projectName;

    console.log('[StatusReport] Exporting', visibleBundles.length, 'deliverables from', scope);
    setReportLoading(true);
    fetch('api/v1/governance/bundles/report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projectName: projectName,
        bundles: visibleBundles,
        membersCache: membersCache,
        generatedBy: generatedBy,
        filtersSummary: filtersSummary,
        scope: scope,
      }),
    })
      .then(function(resp: Response) {
        if (!resp.ok) return resp.text().then(function(t: string) { throw new Error(t); });
        const cd = resp.headers.get('Content-Disposition') || '';
        const m = cd.match(/filename="([^"]+)"/);
        const serverName = m ? m[1] : '';
        return resp.blob().then(function(b: Blob) { return { blob: b, name: serverName }; });
      })
      .then(function(result) {
        if (!result) return;
        const blob = result.blob;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        if (result.name) {
          a.download = result.name;
        } else {
          const d = new Date();
          const pad = function(n: number) { return n < 10 ? '0' + n : '' + n; };
          const stamp = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()) + '_' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + 'UTC';
          const scopeTag = projectList.length > 1 ? 'MultiProject' : projectName;
          const safeScope = scopeTag.replace(/[^A-Za-z0-9_-]/g, '_');
          a.download = 'QC_Status_Report_' + safeScope + '_' + stamp + '_' + visibleBundles.length + 'deliverables.pdf';
        }
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        console.log('[StatusReport] Download triggered');
      })
      .catch(function(err: unknown) {
        console.error('[StatusReport] Error:', err);
        message.error('Status report failed: ' + (err as Error).message);
      })
      .finally(function() { setReportLoading(false); });
  }

  // Clickable stat cards -toggle filter when clicked
  function handleStatClick(type: string) {
    if (activeStatCard === type) {
      // Click the same card again -deselect
      clearFilters();
      return;
    }
    // Clear other filters, apply this one
    setSearchText(''); setFilterPolicies([]); setFilterState(null); setFilterAssignee(null); setFilterFlags([]); setFilterStage(null);
    setActiveStatCard(type);
    if (type === 'active') setFilterState('Active');
    else if (type === 'openFindings') setFilterFlags(['open_findings']);
    else if (type === 'unassigned') setFilterFlags(['unassigned']);
    else if (type === 'complete') setFilterState('Complete');
    else if (type === 'assignedToMe') { const myUser = props.currentUser && props.currentUser.userName; if (myUser) setFilterAssignee(myUser); }
    // 'total' clears all filters
  }

  // Deliverable name options for column filter
  const deliverableOptions = useMemo(function() {
    const names: Record<string, boolean> = {};
    bundles.forEach(function(b: Bundle) { if (b.name) names[b.name] = true; });
    return Object.keys(names).sort();
  }, [bundles]);

  // Excel-like column filters + sorters (filterSearch enables search inside filter dropdowns)
  const columns: TableColumnsType<Bundle> = [
    {
      title: capFirst(B), dataIndex: 'name', key: 'name', width: 140, fixed: 'left',
      filters: deliverableOptions.map(function(n: string) { return { text: n, value: n }; }),
      filterSearch: true,
      onFilter: function(v, r) { return r.name === v; },
      sorter: function(a, b) { return (a.name as string).localeCompare(b.name as string); },
      render: function(name: string, record: Bundle) {
        const nameColor = record.state === 'Complete' ? '#28A464' : record.state === 'Archived' ? '#8F8FA3' : '#543FDE';
        const id = (record.id || record.name) as string;
        const hiddenMatches = hiddenStageMatchIds[id];
        return (
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <a
              style={{ fontWeight: 600, color: nameColor, fontSize: 12 }}
              onClick={function(e) { e.stopPropagation(); if (onSelectBundle) onSelectBundle(record); }}
            >{name}</a>
            {hiddenMatches && hiddenMatches.length > 0
              ? <Tooltip title={'Search matched assignee in hidden stage' + (hiddenMatches.length > 1 ? 's' : '') + ': ' + hiddenMatches.join(', ')}>
                  <span style={{ color: '#8F8FA3', fontSize: 11, cursor: 'help', lineHeight: 1 }}>{'ⓘ'}</span>
                </Tooltip>
              : null}
          </span>
        );
      }
    },
    { title: 'Project', dataIndex: 'projectName', key: 'project', width: 130,
      filters: projectOptions.map(function(p: string) { return { text: p, value: p }; }),
      filterSearch: true,
      onFilter: function(v, r) { return r.projectName === v; },
      sorter: function(a, b) { return (a.projectName || '').localeCompare(b.projectName || ''); },
      render: function(t: string | undefined) { return <span style={{ fontSize: 12 }}>{t || '–'}</span>; } },
    { title: capFirst(P), dataIndex: 'policyName', key: 'policy', width: 150, ellipsis: true,
      filters: policyOptions.map(function(p: string) { return { text: p, value: p }; }),
      filterSearch: true,
      onFilter: function(v, r) { return r.policyName === v; },
      render: function(t: string | undefined) { return t ? <Tag style={{ fontSize: 10 }}>{t}</Tag> : '–'; } },
    { title: 'Progress', key: 'progress', width: 130,
      sorter: function(a, b) { return getBundleProgress(a) - getBundleProgress(b); },
      render: function(_: unknown, record: Bundle) { return <StagePipeline
        bundle={record}
        onFindingsClick={function(b: Bundle) { setFindingsDrawerBundle(b); setFindingsDrawerOpen(true); }}
        onSelectBundle={onSelectBundle}
      />; } },
    { title: 'Current Stage', dataIndex: 'stage', key: 'stage', width: 130, ellipsis: true,
      filters: allStageNames.map(function(s: string) { return { text: s, value: s }; }),
      filterSearch: true,
      onFilter: function(v, r) { return r.stage === v; },
      sorter: function(a, b) { return (a.stage || '').localeCompare(b.stage || ''); },
      render: function(t: string | undefined) { return <span style={{ fontSize: 12 }}>{t || '–'}</span>; } },
    { title: 'Assignee', key: 'assignee', width: 160,
      filters: ([{ text: 'Unassigned', value: '__unassigned__' }] as { text: string; value: string }[]).concat(
        assigneeOptions.map(function(n: string) { return { text: n, value: n }; })
      ),
      filterSearch: true,
      onFilter: function(v, r) {
        const name = r.stageAssignee && r.stageAssignee.name;
        return v === '__unassigned__' ? !name : name === v;
      },
      sorter: function(a, b) {
        const an = (a.stageAssignee && a.stageAssignee.name) || '';
        const bn = (b.stageAssignee && b.stageAssignee.name) || '';
        return an.localeCompare(bn);
      },
      render: function(_: unknown, record: Bundle) {
        const pmc = props.projectMembersCache || {};
        const members = pmc[record.projectId as string] || [];
        // Format member label: "First Last (username)" or just "(username)" if no name
        function fmtMember(m: Member) {
          const full = ((m.firstName || '') + ' ' + (m.lastName || '')).trim();
          return full ? full + ' (' + (m.userName || m.id) + ')' : (m.userName || m.name || m.id);
        }
        const memberOpts: SelectOption[] = members.map(function(m: Member) {
          return { label: fmtMember(m), value: m.id };
        });
        // Find the current stage and its stageId + assignee
        let currentStageId: string | null = null;
        let currentStageAssignee: UserRef | null = record.stageAssignee || null;
        if (record.stages && record.stage) {
          const match = record.stages.find(function(s: Stage) { return s.stage && s.stage.name === record.stage; });
          if (match) {
            currentStageId = match.stageId || (match.stage && match.stage.id) || null;
            if (!currentStageAssignee && match.assignee) currentStageAssignee = match.assignee;
          }
        }
        let assigneeId = currentStageAssignee ? currentStageAssignee.id : undefined;
        // Resolve assignee display name: look up from members cache first, then fall back to name/userName field
        let assigneeName: string | null = null;
        let memberMatch: Member | undefined = undefined;
        if (assigneeId) {
          memberMatch = members.find(function(m: Member) { return m.id === assigneeId; });
          // Fallback: match by userName if ID match fails (governance vs v4 ID mismatch)
          if (!memberMatch && currentStageAssignee) {
            const saName = currentStageAssignee.name || currentStageAssignee.userName;
            if (saName) {
              memberMatch = members.find(function(m: Member) { return m.userName === saName; });
              if (memberMatch) {
                console.info('[Assignee] ID mismatch resolved via userName for', record.name, ':', assigneeId, '→', memberMatch.id, '(' + saName + ')');
                // Update the assigneeId so the Select value matches the option
                assigneeId = memberMatch.id;
              }
            }
          }
          if (memberMatch) assigneeName = fmtMember(memberMatch);
        }
        if (!assigneeName && currentStageAssignee) {
          const sa = currentStageAssignee;
          const full = ((sa.firstName || '') + ' ' + (sa.lastName || '')).trim();
          assigneeName = full ? full + ' (' + (sa.name || sa.userName || '') + ')' : (sa.name || sa.userName || null);
        }
        if (!assigneeName && assigneeId && !window._assigneeWarnedIds) window._assigneeWarnedIds = {};
        if (!assigneeName && assigneeId && !window._assigneeWarnedIds![assigneeId]) {
          window._assigneeWarnedIds![assigneeId] = true;
          console.warn('[Assignee] Could not resolve name for assignee ID', assigneeId, '- sample bundle:', record.name, '- assignee:', JSON.stringify(currentStageAssignee), '- members count:', members.length, '- projectId:', record.projectId);
        }

        if (memberOpts.length > 0) {
          // If assignee ID exists but isn't in the member list, add a placeholder option so the Select shows a name, not an ID
          if (assigneeId && !memberOpts.some(function(o) { return o.value === assigneeId; })) {
            memberOpts.unshift({ label: assigneeName || 'Unknown user (' + (currentStageAssignee && (currentStageAssignee.name || currentStageAssignee.id) || '?') + ')', value: assigneeId });
          }
          return <Select
            size="small"
            placeholder="Assign..."
            value={assigneeId || undefined}
            style={{ width: '100%', fontSize: 11 }}
            showSearch
            allowClear
            options={memberOpts}
            optionFilterProp="label"
            onClick={function(e) { e.stopPropagation(); }}
            onChange={function(userId: string | undefined) {
              if (!currentStageId) { message.error('Missing stage ID'); return; }
              const memberMatch = userId ? members.find(function(mm: Member) { return mm.id === userId; }) : null;
              const body = { assignee: userId ? { id: userId, userName: memberMatch ? memberMatch.userName : undefined, name: memberMatch ? memberMatch.userName : undefined } : null };
              reassignStage(record.id, currentStageId, body)
                .then(function(resp) {
                  // Check read-back verification BEFORE updating local state
                  if (resp.verified === false) {
                    const actualName = resp.actualAssignee ? (resp.actualAssignee.name || resp.actualAssignee.userName || resp.actualAssignee.id || '') : '';
                    // Revert the select to the actual value from Domino
                    if (resp.actualAssignee) {
                      record.stageAssignee = resp.actualAssignee;
                      if (record.stages) {
                        record.stages.forEach(function(s: Stage) {
                          if ((s.stageId || (s.stage && s.stage.id)) === currentStageId) {
                            s.assignee = resp.actualAssignee;
                          }
                        });
                      }
                    }
                    const dbg = resp._debug || {};
                    const isUnassign = dbg.isUnassign;
                    const descParts: React.ReactNode[] = [];
                    if (isUnassign) {
                      descParts.push(<p>{'Tried to unassign but Domino did not clear the assignee. The stage is still assigned to ' + (actualName || 'someone') + '.'}</p>);
                      descParts.push(<p style={{ marginTop: 6, fontSize: 12, color: '#65657B' }}>{'Domino\'s governance API may not support unassignment via PATCH. You may need to unassign directly in Domino.'}</p>);
                    } else {
                      descParts.push(<p>{actualName
                        ? 'Domino accepted the request but the stage is still assigned to ' + actualName + '.'
                        : 'Domino accepted the request but did not persist the change.'}</p>);
                      descParts.push(<p style={{ marginTop: 6, fontSize: 12, color: '#65657B' }}>{'Common causes: the assignee is not a collaborator on this project, or the ' + B.toLowerCase() + ' is in a state that prevents changes.'}</p>);
                      descParts.push(<p style={{ marginTop: 4, fontSize: 12, fontWeight: 500 }}>{'Fix: Verify the assignee is a project collaborator in Domino.'}</p>);
                    }
                    if (debugMode) {
                      descParts.push(<pre style={{ fontSize: 10, whiteSpace: 'pre-wrap', margin: '8px 0 0', maxHeight: 250, overflow: 'auto', background: '#f5f5f5', padding: 8, borderRadius: 4 }}>{JSON.stringify(dbg, null, 2)}</pre>);
                    }
                    notification.warning({
                      message: isUnassign ? 'Unassign not supported by Domino' : 'Assignment did not save in Domino',
                      description: <div>{descParts}</div>,
                      duration: debugMode ? 0 : 12,
                    });
                  } else {
                    // Only update local state after verification succeeds or is indeterminate
                    let newAssignee: UserRef | null = null;
                    if (userId) {
                      const m = members.find(function(mm: Member) { return mm.id === userId; });
                      if (m) {
                        newAssignee = { id: m.id, name: m.userName, firstName: m.firstName, lastName: m.lastName };
                      } else if (resp && resp.assignee) {
                        newAssignee = resp.assignee;
                      } else {
                        // Preserve userName from the selected option label so re-renders don't show "Unknown user"
                        const selectedOpt = memberOpts.find(function(o) { return o.value === userId; });
                        newAssignee = { id: userId, name: (selectedOpt ? selectedOpt.label : userId) as string };
                      }
                    }
                    record.stageAssignee = newAssignee;
                    if (record.stages) {
                      record.stages.forEach(function(s: Stage) {
                        if ((s.stageId || (s.stage && s.stage.id)) === currentStageId) {
                          s.assignee = newAssignee;
                        }
                      });
                    }
                    if (resp.verified === true) {
                      message.success('Assignee updated -verified in Domino');
                    } else {
                      message.success('Assignee updated (verification pending)');
                    }
                  }
                  // Force table re-render
                  setRerenderKey(function(k: number) { return k + 1; });
                })
                .catch(function(err: unknown) {
                  const detail = (err as Error).message || String(err);
                  const bundleName = record.name || record.id;
                  const friendlyDetail = parseServerError(detail);
                  notification.error({
                    message: 'Reassignment failed for ' + bundleName,
                    description: detail.indexOf('403') !== -1 ? 'You do not have permission to reassign this stage. Check that you are a collaborator on the project.' : detail.indexOf('404') !== -1 ? 'This deliverable or stage was not found. It may have been deleted -try refreshing the page.' : friendlyDetail,
                    duration: 8,
                  });
                });
            }}
          />;
        }
        return assigneeName
          ? <span style={{ fontSize: 12 }}>{assigneeName}</span>
          : <span style={{ color: ref.yellow[700], fontSize: 11, fontWeight: 500 }}>Unassigned</span>;
      }
    },
    { title: 'State', dataIndex: 'state', key: 'state', width: 80,
      filters: [
        { text: 'Active', value: 'Active' },
        { text: 'Complete', value: 'Complete' },
        { text: 'Archived', value: 'Archived' },
      ],
      onFilter: function(v, r) { return r.state === v; },
      render: function(s: string) { return <Tag color={stateColor(s)} style={{ fontSize: 11 }}>{s}</Tag>; } },
    { title: <Tooltip title={'Attachments (⚠ = outdated snapshots)'}><PaperClipOutlined style={{ fontSize: 14, color: '#8F8FA3' }} /></Tooltip>, key: 'attachments', width: 60, align: 'center',
      sorter: function(a, b) { return (a._attachments || []).length - (b._attachments || []).length; },
      filters: [
        { text: 'Has Stale Snapshots', value: 'stale' },
      ],
      onFilter: function(v, r) {
        if (v === 'stale') return countStaleAttachments(r) > 0;
        return true;
      },
      render: function(_: unknown, record: Bundle) {
        const count = (record._attachments || []).length;
        if (count === 0) return <span style={{ color: color.textDisabled, fontSize: 11 }}>{'–'}</span>;
        const stale = countStaleAttachments(record);
        const clickHandler = function(e: React.MouseEvent) { e.stopPropagation(); if (onSelectBundle) onSelectBundle(record, 'attachments'); };
        if (stale > 0) {
          return (
            <Tooltip title={count + ' attachment' + (count > 1 ? 's' : '') + ' – ' + stale + ' outdated snapshot' + (stale > 1 ? 's' : '') + '. Click to review.'}>
              <span
                style={{ display: 'inline-flex', alignItems: 'center', gap: 2, cursor: 'pointer' }}
                onClick={clickHandler}
              >
                <span style={{ color: '#543FDE', fontSize: 12, fontWeight: 600 }}>{count}</span>
                <span style={{ color: ref.orange[800], fontSize: 12 }}>{'⚠'}</span>
              </span>
            </Tooltip>
          );
        }
        return (
          <Tooltip title={'Click to view ' + count + ' attachment' + (count > 1 ? 's' : '')}>
            <span
              style={{ color: '#543FDE', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              onClick={clickHandler}
            >{count}</span>
          </Tooltip>
        );
      }
    },
    { title: <Tooltip title={'Status indicators for each deliverable. ⚠ = count of open findings (not Done/Won\'t Do). ∅ = current stage has no assignee. ✓ = all approvals are approved. Use the filter to isolate flagged items.'} overlayStyle={{ maxWidth: 320 }}><span style={{ cursor: 'help', borderBottom: `1px dashed ${color.textDisabled}` }}>Flags</span></Tooltip>, key: 'flags', width: 70,
      filters: [
        { text: 'Open Findings', value: 'open_findings' },
        { text: 'Unassigned', value: 'unassigned' },
        { text: 'Approved', value: 'approved' },
      ],
      onFilter: function(v, r) {
        if (v === 'open_findings') return !!(r._findings && r._findings.some(function(f) { return f.status !== 'Done' && f.status !== 'WontDo'; }));
        if (v === 'unassigned') return !r.stageAssignee || !r.stageAssignee.name;
        if (v === 'approved') return !!(r._approvals && r._approvals.length > 0 && r._approvals.every(function(a) { return a.status === 'Approved'; }));
        return true;
      },
      render: function(_: unknown, record: Bundle) { return <StatusFlags bundle={record} onFindingsClick={function(b: Bundle) { setFindingsDrawerBundle(b); setFindingsDrawerOpen(true); }} />; } },
  ];

  // Positional per-stage column pairs: Stage 1 / Stage 1 Assignee, Stage 2 / Stage 2 Assignee, …
  const perStageCols = useMemo(function() {
    const statusColorMap: Record<string, string> = { Current: 'gold', Completed: 'green', Future: 'blue' };
    const result: TableColumnsType<Bundle> = [];

    for (let n = 1; n <= maxStageCount; n++) {
      (function(idx: number) {  // idx is 0-based, label is 1-based
        const label = 'Stage ' + (idx + 1);

        // Helper: get stage object and computed status at position idx
        function getStageAt(bundle: Bundle): { stageObj: Stage; status: string; name: string } | null {
          if (!bundle.stages || idx >= bundle.stages.length) return null;
          const stageObj = bundle.stages[idx];
          if (!stageObj || !stageObj.stage) return null;
          const currentIdx = deriveBundleStageIndex(bundle);
          const isComplete = bundle.state === 'Complete';
          const status = isComplete || idx < currentIdx ? 'Completed' : idx === currentIdx ? 'Current' : 'Future';
          return { stageObj: stageObj, status: status, name: stageObj.stage.name || '' };
        }

        // ── Stage name column ─────────────────────────────────────
        // Collect unique stage names at this position for filter
        const stageNameFilters: { text: string; value: string }[] = [];
        const seenNames: Record<string, boolean> = {};
        bundles.forEach(function(b: Bundle) {
          const info = getStageAt(b);
          if (info && info.name && !seenNames[info.name]) {
            seenNames[info.name] = true;
            stageNameFilters.push({ text: info.name, value: info.name });
          }
        });
        stageNameFilters.sort(function(a, b) { return a.text.localeCompare(b.text); });

        result.push({
          title: label,
          key: 'st_' + (idx + 1),
          width: 150,
          ellipsis: true,
          sorter: function(a, b) {
            const ia = getStageAt(a); const ib = getStageAt(b);
            return (ia ? ia.name : '').localeCompare(ib ? ib.name : '');
          },
          filters: stageNameFilters,
          filterSearch: true,
          onFilter: function(value, record) {
            const info = getStageAt(record);
            return !!(info && info.name === value);
          },
          render: function(_: unknown, record: Bundle) {
            const info = getStageAt(record);
            if (!info) return <span style={{ color: color.textDisabled, fontSize: 11 }}>{'–'}</span>;
            return (
              <span style={{ fontSize: 12 }}>
                <span>{info.name}</span>
                <Tag color={statusColorMap[info.status] || 'default'} style={{ fontSize: 10, marginLeft: 6 }}>{info.status}</Tag>
              </span>
            );
          },
        });

        // ── Stage assignee column ─────────────────────────────────
        const assigneeFilters: { text: string; value: string }[] = [{ text: 'Unassigned', value: '__unassigned__' }];
        const seenAssignees: Record<string, boolean> = {};
        bundles.forEach(function(b: Bundle) {
          const info = getStageAt(b);
          if (!info) return;
          const aName = info.stageObj.assignee && (info.stageObj.assignee.name || info.stageObj.assignee.userName);
          if (aName && !seenAssignees[aName]) {
            seenAssignees[aName] = true;
            assigneeFilters.push({ text: aName, value: aName });
          }
        });

        result.push({
          title: label + ' Assignee',
          key: 'sa_' + (idx + 1),
          width: 160,
          sorter: function(a, b) {
            const ia = getStageAt(a); const ib = getStageAt(b);
            const aa = (ia && ia.stageObj.assignee && (ia.stageObj.assignee.name || ia.stageObj.assignee.userName)) || '';
            const bb = (ib && ib.stageObj.assignee && (ib.stageObj.assignee.name || ib.stageObj.assignee.userName)) || '';
            return aa.localeCompare(bb);
          },
          filters: assigneeFilters,
          filterSearch: true,
          onFilter: function(value, record) {
            const info = getStageAt(record);
            const aName = info && info.stageObj.assignee && (info.stageObj.assignee.name || info.stageObj.assignee.userName);
            if (value === '__unassigned__') return !aName;
            return aName === value;
          },
          render: function(_: unknown, record: Bundle) {
            const info = getStageAt(record);
            if (!info) return <span style={{ color: color.textDisabled, fontSize: 11 }}>{'–'}</span>;
            const stageObj = info.stageObj;
            const pmc = props.projectMembersCache || {};
            const members = pmc[record.projectId as string] || [];
            function fmtMember(m: Member) {
              const full = ((m.firstName || '') + ' ' + (m.lastName || '')).trim();
              return full ? full + ' (' + (m.userName || m.id) + ')' : (m.userName || m.name || m.id);
            }
            const memberOpts: SelectOption[] = members.map(function(m: Member) { return { label: fmtMember(m), value: m.id }; });
            const stageId = stageObj.stageId || (stageObj.stage && stageObj.stage.id);
            const assigneeRaw = stageObj.assignee || null;
            let assigneeId = assigneeRaw ? assigneeRaw.id : undefined;
            let assigneeName: string | null = null;
            let memberMatch: Member | undefined = undefined;
            if (assigneeId) {
              memberMatch = members.find(function(m: Member) { return m.id === assigneeId; });
              if (!memberMatch && assigneeRaw) {
                const saName = assigneeRaw.name || assigneeRaw.userName;
                if (saName) {
                  memberMatch = members.find(function(m: Member) { return m.userName === saName; });
                  if (memberMatch) assigneeId = memberMatch.id;
                }
              }
              if (memberMatch) assigneeName = fmtMember(memberMatch);
            }
            if (!assigneeName && assigneeRaw) {
              const sa = assigneeRaw;
              const full = ((sa.firstName || '') + ' ' + (sa.lastName || '')).trim();
              assigneeName = full ? full + ' (' + (sa.name || sa.userName || '') + ')' : (sa.name || sa.userName || null);
            }
            if (assigneeId && !memberOpts.some(function(o) { return o.value === assigneeId; })) {
              memberOpts.unshift({ label: assigneeName || 'Unknown user (' + (assigneeRaw && (assigneeRaw.name || assigneeRaw.id) || '?') + ')', value: assigneeId });
            }
            if (memberOpts.length > 0) {
              return <Select
                size="small"
                placeholder="Assign..."
                value={assigneeId || undefined}
                style={{ width: '100%', fontSize: 11 }}
                showSearch
                allowClear
                options={memberOpts}
                optionFilterProp="label"
                onClick={function(e) { e.stopPropagation(); }}
                onChange={function(userId: string | undefined) {
                  if (!stageId) { message.error('Missing stage ID'); return; }
                  const mm = userId ? members.find(function(m: Member) { return m.id === userId; }) : null;
                  const body = { assignee: userId ? { id: userId, userName: mm ? mm.userName : undefined, name: mm ? mm.userName : undefined } : null };
                  reassignStage(record.id, stageId, body)
                    .then(function(resp) {
                      if (resp.verified === false) {
                        const actualName = resp.actualAssignee ? (resp.actualAssignee.name || resp.actualAssignee.userName || resp.actualAssignee.id || '') : '';
                        notification.warning({
                          message: 'Assignment did not save in Domino',
                          description: actualName ? 'The stage is still assigned to ' + actualName + '.' : 'Domino did not persist the change.',
                          duration: 10,
                        });
                      } else {
                        stageObj.assignee = userId
                          ? (mm ? { id: mm.id, name: mm.userName, firstName: mm.firstName, lastName: mm.lastName } : { id: userId })
                          : null;
                        message.success(resp.verified === true ? 'Assignee updated -verified in Domino' : 'Assignee updated (verification pending)');
                      }
                      setRerenderKey(function(k: number) { return k + 1; });
                    })
                    .catch(function(err: unknown) {
                      const detail = (err as Error).message || String(err);
                      notification.error({
                        message: 'Reassignment failed',
                        description: detail.indexOf('403') !== -1 ? 'Permission denied -check project collaborator access.' : parseServerError(detail),
                        duration: 8,
                      });
                    });
                }}
              />;
            }
            return assigneeName
              ? <span style={{ fontSize: 12 }}>{assigneeName}</span>
              : <span style={{ color: ref.yellow[700], fontSize: 11, fontWeight: 500 }}>Unassigned</span>;
          },
        });
      })(n - 1);
    }

    return result;
  }, [maxStageCount, bundles]);

  // All columns combined (per-stage pairs appended; hidden by default via shownStageCols)
  const allColumns: TableColumnsType<Bundle> = columns.concat(perStageCols);

  // Charts — only render after enrichment is complete
  useEffect(function() {
    if (bundles.length === 0 || props.enriching) return;
    const timer = setTimeout(function() {
      const el = document.getElementById('qc-chart-status');
      if (!el) return;
      Highcharts.chart('qc-chart-status', {
        chart: { type: 'pie', height: 180, backgroundColor: 'transparent' },
        title: { text: undefined },
        plotOptions: {
          pie: {
            innerSize: '55%',
            cursor: 'pointer',
            dataLabels: { enabled: true, format: '{point.name}: {point.y}', style: { fontSize: '10px' } },
            point: { events: { click: function(this: Highcharts.Point) {
              const stateName = this.name;
              setSearchText(''); setFilterPolicies([]); setFilterState(null); setFilterAssignee(null); setFilterFlags([]); setFilterStage(null);
              setActiveStatCard(stateName === 'Active' ? 'active' : stateName === 'Complete' ? 'complete' : null);
              setFilterState(stateName);
            } } },
          },
        },
        series: [{
          type: 'pie',
          name: capFirst(B) + 's',
          data: [
            { name: 'Active', y: stats.active, color: '#543FDE' },
            { name: 'Complete', y: stats.complete, color: '#28A464' },
            { name: 'Archived', y: stats.archived, color: color.textDisabled },
          ].filter(function(d) { return d.y > 0; }),
        }],
        credits: { enabled: false },
      });
    }, 600);
    return function() { clearTimeout(timer); };
  }, [bundles, stats, props.enriching]);

  useEffect(function() {
    if (bundles.length === 0 || props.enriching) return;
    const timer = setTimeout(function() {
      const el = document.getElementById('qc-chart-stages');
      if (!el) return;
      const stageMap: Record<string, number> = {};
      bundles.forEach(function(b: Bundle) { const s = b.stage || 'Unknown'; stageMap[s] = (stageMap[s] || 0) + 1; });
      const stageNames = Object.keys(stageMap);
      const stageCounts = stageNames.map(function(n: string) { return stageMap[n]; });
      Highcharts.chart('qc-chart-stages', {
        chart: { type: 'bar', height: Math.max(160, stageNames.length * 24), backgroundColor: 'transparent' },
        title: { text: undefined },
        xAxis: { categories: stageNames, labels: { style: { fontSize: '10px' } } },
        yAxis: { title: { text: undefined }, allowDecimals: false },
        plotOptions: { bar: { borderRadius: 3, cursor: 'pointer', point: { events: { click: function(this: Highcharts.Point) {
          const stageName = this.category as string;
          setSearchText(''); setFilterPolicies([]); setFilterState(null); setFilterAssignee(null); setFilterFlags([]);
          setFilterStage(function(prev) { return prev === stageName ? null : stageName; });
          setActiveStatCard(null);
        } } } } },
        series: [{ type: 'bar', name: capFirst(B) + 's', data: stageCounts, showInLegend: false }],
        credits: { enabled: false },
      });
    }, 600);
    return function() { clearTimeout(timer); };
  }, [bundles]);

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <h1 style={{ margin: 0 }}>Clinical Reporting Hub</h1>
            {props.savedViewsNode || null}
            {props.saveViewBtn || null}
          </div>
          <p>{'Track all ' + capFirst(B).toLowerCase() + 's across projects and ' + capFirst(P).toLowerCase() + 's'}</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          {/* Full buttons on wide screens */}
          <div className="header-actions-full">
            <Tooltip title={filtered.length + ' ' + capFirst(B).toLowerCase() + 's will be included (based on current filters)'}>
              <Button
                onClick={exportStatusReport}
                loading={reportLoading}
                disabled={filtered.length === 0}
                icon={<DownloadOutlined />}
              >Status Report</Button>
            </Tooltip>
            <Tooltip title={'Import ' + capFirst(B).toLowerCase() + 's from a CSV file'}>
              <Button
                onClick={function() { setCsvDrawerOpen(true); }}
                icon={<UploadOutlined />}
              >Import CSV</Button>
            </Tooltip>
          </div>
          {/* Collapsed overflow menu on narrow screens */}
          <div className="header-actions-collapsed">
            <Dropdown
              menu={{
                items: [
                  { key: 'report', label: 'Status Report', icon: <DownloadOutlined />, disabled: filtered.length === 0, onClick: exportStatusReport },
                  { key: 'csv', label: 'Import CSV', icon: <UploadOutlined />, onClick: function() { setCsvDrawerOpen(true); } },
                ]
              }}
              trigger={['click']}
              placement="bottomRight"
            >
              <Button icon={<EllipsisOutlined />} />
            </Dropdown>
          </div>
        </div>
      </div>

      {/* CSV Upload Drawer */}
      <CSVUploadDrawer
        visible={csvDrawerOpen}
        onClose={function() { setCsvDrawerOpen(false); }}
        policies={policies}
        projects={projectObjects}
        bundles={bundles}
        connected={connected}
        onComplete={onRefresh}
        terms={terms}
      />

      {/* Charts row — only render once enrichment is complete */}
      <div className="two-col" style={{ marginBottom: 16 }}>
        <div className="panel chart-panel">
          <div className="panel-header"><span className="panel-title">{capFirst(B) + ' Status Distribution'}</span></div>
          <div className="panel-body" style={{ padding: '12px 16px' }}>
            {props.enriching
              ? <Skeleton active title={false} paragraph={{ rows: 4, width: ['60%', '80%', '50%', '70%'] }} />
              : bundles.length > 0
                ? <div id="qc-chart-status" style={{ height: 180 }} />
                : <EmptyState text="No data" />}
          </div>
        </div>
        <div className="panel" style={{ overflow: 'hidden', minWidth: 0 }}>
          <div className="panel-header"><span className="panel-title">{capFirst(B) + 's by Current Stage'}</span></div>
          <div className="panel-body" style={{ padding: '12px 16px' }}>
            {props.enriching
              ? <Skeleton active title={false} paragraph={{ rows: 5, width: ['90%', '70%', '80%', '50%', '65%'] }} />
              : bundles.length > 0
                ? <div id="qc-chart-stages" style={{ minHeight: 160, width: '100%', overflow: 'hidden' }} />
                : <EmptyState text="No data" />}
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="stats-row">
        <div className={'stat-card-clickable' + (activeStatCard === 'total' ? ' stat-card-active' : '')} onClick={function() { handleStatClick('total'); }}>
          <StatCard label={'All ' + capFirst(B) + 's'} value={stats.total} color="primary" /></div>
        <div className={'stat-card-clickable' + (activeStatCard === 'assignedToMe' ? ' stat-card-active' : '')} onClick={function() { handleStatClick('assignedToMe'); }}>
          <StatCard label="Assigned to Me" value={stats.assignedToMe} color="primary" /></div>
        <div className={'stat-card-clickable' + (activeStatCard === 'unassigned' ? ' stat-card-active' : '')} onClick={function() { handleStatClick('unassigned'); }}>
          <StatCard label="Unassigned" value={stats.unassigned} color={stats.unassigned > 0 ? 'warning' : ''} /></div>
        <div className={'stat-card-clickable' + (activeStatCard === 'openFindings' ? ' stat-card-active' : '')} onClick={function() { handleStatClick('openFindings'); }}>
          <StatCard label="Has Findings" value={stats.openFindings} color={stats.openFindings > 0 ? 'danger' : ''} /></div>
      </div>

      {/* Scope filter bar — search left, scope filters middle, columns icon right */}
      {props.filterBar ? <div className="global-filter-bar">
        {/* Search — leftmost */}
        <Input
          placeholder={'Search ' + capFirst(B).toLowerCase() + 's...'}
          value={searchText}
          onChange={function(e) { setSearchText(e.target.value); setActiveStatCard(null); }}
          allowClear
          style={{ width: 220 }}
          prefix={<SearchOutlined style={{ color: '#8F8FA3' }} />}
        />
        {/* Middle — scope filter groups from App (Saved Views, Project, Tags, State, Save View, chips) */}
        {props.filterBar.props.children}
        {/* Columns icon button — pinned top-right, aligned to first row */}
        <span style={{ position: 'absolute', top: 10, right: 12 }}>
        <ColumnVisibilityDropdown
          iconOnly
          columns={allColumns.map(function(c) { return { key: c.key as string, title: typeof c.title === 'string' ? c.title : (c.key as string) }; })}
          hiddenKeys={(function() {
            const stageCols = perStageCols.map(function(c) { return c.key as string; });
            const hiddenStageCols = stageCols.filter(function(k: string) { return shownStageCols.indexOf(k) < 0; });
            return hiddenCols.concat(hiddenStageCols);
          })()}
          onToggle={function(key: string) {
            if (key.startsWith('st_') || key.startsWith('sa_')) {
              setShownStageCols(function(prev) {
                return prev.indexOf(key) >= 0 ? prev.filter(function(k: string) { return k !== key; }) : prev.concat([key]);
              });
            } else {
              setHiddenCols(function(prev) {
                return prev.indexOf(key) >= 0 ? prev.filter(function(k: string) { return k !== key; }) : prev.concat([key]);
              });
            }
          }}
        /></span>
      </div> : null}

      {/* Main panel */}
      <div className="panel">
        {/* Bulk actions */}
        <BulkActionBar
          count={selectedRowKeys.length}
          selectedKeys={selectedRowKeys}
          bundles={bundles}
          onClear={function() { setSelectedRowKeys([]); }}
          onRefresh={function() { setSelectedRowKeys([]); }}
          terms={terms}
          projectMembersCache={props.projectMembersCache}
        />

        {/* Table header: count */}
        <div style={{ display: 'flex', alignItems: 'center', padding: '10px 16px', borderBottom: '1px solid #E0E0E0' }}>
          <span style={{ fontSize: 14, fontWeight: 600, color: '#2E2E38', letterSpacing: '-0.01em' }}>
            {'Showing ' + filtered.length + ' ' + (filtered.length === 1 ? capFirst(B) : capFirst(B) + 's')}
          </span>
          {filtered.length < bundles.length
            ? <span style={{ fontSize: 13, color: '#8F8FA3', marginLeft: 8 }}>{'of ' + bundles.length + ' total'}</span>
            : null}
        </div>

        {/* Active stage filter indicator */}
        {filterStage ? <div style={{ padding: '4px 12px' }}>
          <Tag closable color="purple" onClose={function() { setFilterStage(null); }}>{'Stage: ' + filterStage}</Tag>
        </div> : null}

        {/* Table */}
        <div className="panel-body-flush">
          {(function() {
            // Apply column widths and visibility (per-stage cols hidden unless in shownStageCols)
            const visibleCols = allColumns.filter(function(c) {
              const key = c.key as string;
              if (key.startsWith('st_') || key.startsWith('sa_')) return shownStageCols.indexOf(key) >= 0;
              return hiddenCols.indexOf(key) < 0;
            });
            const resizableCols = visibleCols.map(function(col) {
              const key = col.key as string;
              const w = colWidths[key] || col.width;
              return Object.assign({}, col, {
                width: w,
                onHeaderCell: function() {
                  return {
                    width: w,
                    onResize: function(newWidth: number) {
                      setColWidths(function(prev) {
                        const next = Object.assign({}, prev);
                        next[key] = newWidth;
                        return next;
                      });
                    },
                  } as unknown as React.HTMLAttributes<HTMLElement>;
                },
              });
            });
            return <Table
              dataSource={filtered}
              columns={resizableCols}
              components={{ header: { cell: ResizableHeaderCell } }}
              rowKey={function(r: Bundle) { return (r.id || r.name) as string; }}
              loading={loading}
              scroll={{ x: 1400 }}
              pagination={{ defaultPageSize: 20, size: 'small', showSizeChanger: true, pageSizeOptions: ['20', '50', '100', String(filtered.length > 100 ? filtered.length : 200)], showTotal: function(total: number) { return total + ' ' + capFirst(B).toLowerCase() + 's'; } }}
              rowSelection={{
                selectedRowKeys: selectedRowKeys,
                onChange: function(keys) { setSelectedRowKeys(keys as string[]); },
              }}
              rowClassName={function(record: Bundle) {
                return selectedBundle && (record.id || record.name) === (selectedBundle.id || selectedBundle.name) ? 'selected-row' : '';
              }}
            />;
          })()}
        </div>
        <FindingsDrawer
          visible={findingsDrawerOpen}
          onClose={function() { setFindingsDrawerOpen(false); }}
          bundle={findingsDrawerBundle}
        />
      </div>
    </div>
  );
}

export default QCTrackerPage;
