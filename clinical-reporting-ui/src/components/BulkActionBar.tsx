import { useState } from 'react';
import { Button, Select, message, notification } from 'antd';
import { reassignStage } from '../api/clients/governance';
import { DEFAULT_TERMS } from '../constants';
import { color } from '../theme';
import { parseServerError } from '../utils/format';
import type { Bundle, Stage, Member, ProjectMembersCache, Terms, SelectOption } from '../types/domino';

interface BulkActionBarProps {
  count: number;
  onClear: () => void;
  onRefresh?: () => void;
  terms?: Terms;
  selectedKeys?: string[];
  bundles?: Bundle[];
  projectMembersCache?: ProjectMembersCache;
}

interface StageTarget {
  bundleId: string;
  bundleName?: string;
  stageId?: string | null;
  stageName?: string | null;
  bundle: Bundle;
  stageData: Stage | null;
  skippedNoStage?: boolean;
}

interface AssignResult {
  success: boolean;
  bundleName?: string;
  stageName?: string | null;
  reason?: string;
  verified?: boolean;
  error?: string;
}

interface SkippedEntry {
  bundleName?: string;
  reason: string;
}

// ═══════════════════════════════════════════════════════════════
//  COMPONENT: Bulk Action Bar
// ═══════════════════════════════════════════════════════════════
function BulkActionBar(props: BulkActionBarProps) {
  const count = props.count;
  const onClear = props.onClear;
  const onRefresh = props.onRefresh;
  const terms = props.terms || DEFAULT_TERMS;
  const B = terms.bundle;
  const selectedKeys = props.selectedKeys || [];
  const bundles = props.bundles || [];
  const pmc = props.projectMembersCache || {};

  const _bs = useState<string>('current');
  const bulkStage = _bs[0];
  const setBulkStage = _bs[1];

  const _ba = useState<string | null>(null);
  const bulkAssignee = _ba[0];
  const setBulkAssignee = _ba[1];

  const _bl = useState<boolean>(false);
  const bulkLoading = _bl[0];
  const setBulkLoading = _bl[1];

  if (count === 0) return null;

  // Collect unique project IDs from selected bundles
  const selectedProjectIds: Record<string, boolean> = {};
  selectedKeys.forEach(function(bundleId) {
    const bundle = bundles.find(function(b) { return b.id === bundleId; });
    if (bundle && bundle.projectId) selectedProjectIds[bundle.projectId] = true;
  });
  const selectedPids = Object.keys(selectedProjectIds);

  // Combine all project members for bulk assignment -annotate with project coverage
  const seen: Record<string, { member: Member; projectIds: Record<string, boolean> }> = {};
  const memberOptions: SelectOption[] = [];
  Object.keys(pmc).forEach(function(pid) {
    (pmc[pid] || []).forEach(function(m) {
      if (!seen[m.id]) {
        seen[m.id] = { member: m, projectIds: {} };
      }
      seen[m.id].projectIds[pid] = true;
    });
  });
  Object.keys(seen).forEach(function(id) {
    const entry = seen[id];
    const m = entry.member;
    const coveredCount = selectedPids.filter(function(pid) { return entry.projectIds[pid]; }).length;
    let label = (m.firstName || '') + ' ' + (m.lastName || '') + ' (' + m.userName + ')';
    if (selectedPids.length > 0 && coveredCount < selectedPids.length) {
      label += ' -' + coveredCount + '/' + selectedPids.length + ' projects';
    }
    memberOptions.push({ label: label, value: id });
  });

  // Build stage options from selected bundles -positional only (names vary across QC plans)
  let maxStages = 0;
  selectedKeys.forEach(function(bundleId) {
    const bundle = bundles.find(function(b) { return b.id === bundleId; });
    if (!bundle || !bundle.stages) return;
    if (bundle.stages.length > maxStages) maxStages = bundle.stages.length;
  });
  const stageOptions: Array<{ label: string; value: string }> = [{ label: 'Current Stage', value: 'current' }];
  for (let si = 0; si < maxStages; si++) {
    stageOptions.push({ label: 'Stage ' + (si + 1), value: String(si) });
  }

  // Get the selected bundles with their target stage info
  function getSelectedBundlesWithStages(): StageTarget[] {
    return selectedKeys.map(function(bundleId): StageTarget | null {
      const bundle = bundles.find(function(b) { return b.id === bundleId; });
      if (!bundle) return null;
      const stageNames = (bundle.stages || []).map(function(s) {
        return (s.stage && s.stage.name) || '';
      });
      let targetIdx: number;
      if (bulkStage === 'current') {
        // Find the current (active) stage -stage matching bundle.stage name, or first stage
        targetIdx = -1;
        if (bundle.stage) {
          targetIdx = stageNames.indexOf(bundle.stage);
        }
        if (targetIdx < 0) targetIdx = 0;
      } else {
        targetIdx = parseInt(bulkStage, 10);
        if (targetIdx >= (bundle.stages || []).length) {
          return { bundleId: bundle.id, bundleName: bundle.name, stageId: null, stageName: null, bundle: bundle, stageData: null, skippedNoStage: true };
        }
      }
      const stageData = (bundle.stages || [])[targetIdx];
      if (!stageData) return null;
      const stageId = stageData.stageId || (stageData.stage && stageData.stage.id);
      return { bundleId: bundle.id, bundleName: bundle.name, stageId: stageId, stageName: stageNames[targetIdx], bundle: bundle, stageData: stageData };
    }).filter(function(t): t is StageTarget { return Boolean(t); });
  }

  function handleBulkAssign() {
    if (!bulkAssignee || bulkLoading) return;
    const targets = getSelectedBundlesWithStages();
    if (targets.length === 0) {
      message.warning('No valid stages found for selected ' + B.toLowerCase() + 's');
      return;
    }
    const missingStageIds = targets.filter(function(t) { return !t.stageId; });
    if (missingStageIds.length > 0) {
      const skipReason = bulkStage !== 'current'
        ? missingStageIds.length + ' ' + B.toLowerCase() + '(s) don\'t have a Stage ' + (parseInt(bulkStage, 10) + 1) + ', skipping those'
        : missingStageIds.length + ' ' + B.toLowerCase() + '(s) have no stage ID, skipping those';
      message.warning(skipReason);
    }
    const validTargets = targets.filter(function(t) { return t.stageId; });
    if (validTargets.length === 0) return;

    setBulkLoading(true);
    let bulkMember: Member | undefined;
    Object.keys(pmc).some(function(pid) {
      bulkMember = (pmc[pid] || []).find(function(m) { return m.id === bulkAssignee; });
      return !!bulkMember;
    });
    const body = { assignee: { id: bulkAssignee, userName: bulkMember ? bulkMember.userName : undefined, name: bulkMember ? bulkMember.userName : undefined } };

    // Pre-check: filter out bundles that can't be assigned
    const skipped: SkippedEntry[] = [];
    const eligible: StageTarget[] = [];
    validTargets.forEach(function(t) {
      // Skip archived/complete bundles -Domino silently rejects these
      const state = (t.bundle.state || '').toLowerCase();
      if (state === 'archived') {
        skipped.push({ bundleName: t.bundleName, reason: 'Archived -reactivate in Domino first' });
        return;
      }
      if (state === 'complete') {
        skipped.push({ bundleName: t.bundleName, reason: 'Complete -reopen in Domino first' });
        return;
      }
      // Skip if assignee isn't a collaborator on the bundle's project
      const pid = t.bundle.projectId;
      if (pid && pmc[pid] && !pmc[pid].some(function(m) { return m.id === bulkAssignee; })) {
        skipped.push({ bundleName: t.bundleName, reason: 'Not a collaborator on project ' + (t.bundle.projectName || pid) });
        return;
      }
      eligible.push(t);
    });

    if (eligible.length === 0) {
      setBulkLoading(false);
      notification.error({
        message: 'Cannot assign any of the selected ' + B.toLowerCase() + 's',
        description: <div>
          {skipped.map(function(s, i) { return <p key={i} style={{ fontSize: 12 }}>{'• ' + s.bundleName + ' -' + s.reason}</p>; })}
          <p style={{ marginTop: 8, color: '#65657B', fontSize: 12 }}>{'Domino requires: active ' + B.toLowerCase() + ', and assignee must be a project collaborator.'}</p>
        </div>,
        duration: 15,
      });
      return;
    }

    const promises = eligible.map(function(t): Promise<AssignResult> {
      return reassignStage(t.bundleId, t.stageId as string, body)
        .then(function(resp) {
          if (resp.verified === false) {
            const actualName = resp.actualAssignee ? (resp.actualAssignee.name || resp.actualAssignee.id) : 'nobody';
            return { success: false, bundleName: t.bundleName, stageName: t.stageName, reason: 'Domino did not persist -assignee is still ' + actualName + '. They may need to be added as a collaborator on project ' + (t.bundle.projectName || '') + '.' };
          }
          // Only update local state after verification succeeds
          if (resp && resp.assignee && t.stageData) {
            t.stageData.assignee = resp.assignee;
          }
          return { success: true, bundleName: t.bundleName, stageName: t.stageName, verified: resp.verified };
        })
        .catch(function(err: unknown) {
          const detail = (err as { message?: string })?.message || String(err);
          const reason = detail.indexOf('403') !== -1 ? 'Permission denied -check project collaborator settings' : detail.indexOf('404') !== -1 ? 'Not found' : parseServerError(detail);
          return { success: false, bundleName: t.bundleName, stageName: t.stageName, error: detail, reason: reason };
        });
    });

    Promise.all(promises).then(function(results) {
      setBulkLoading(false);
      const succeeded = results.filter(function(r) { return r.success; });
      const failed = results.filter(function(r) { return !r.success; });
      const verified = succeeded.filter(function(r) { return r.verified === true; });
      const totalAttempted = eligible.length;
      const skippedCount = skipped.length;

      // Build skipped section if any were pre-filtered
      const skippedSection = skippedCount > 0 ? [
        <p style={{ fontWeight: 500, marginTop: 8, fontSize: 12, color: '#8F8FA3' }}>{'Skipped (' + skippedCount + '):'}</p>,
        skipped.map(function(s, i) { return <p key={'skip-' + i} style={{ marginLeft: 8, fontSize: 11, color: '#8F8FA3' }}>{'• ' + s.bundleName + ' -' + s.reason}</p>; })
      ] : [];

      if (failed.length === 0 && succeeded.length > 0) {
        const stageLabel = bulkStage === 'current' ? 'current stage' : 'Stage ' + (parseInt(bulkStage, 10) + 1);
        let msg = 'Assigned ' + stageLabel + ' on ' + succeeded.length + ' ' + B.toLowerCase() + (succeeded.length > 1 ? 's' : '');
        msg += verified.length === succeeded.length ? ' -all verified in Domino' : ' (verification pending for ' + (succeeded.length - verified.length) + ')';
        if (skippedCount > 0) msg += '. ' + skippedCount + ' skipped.';
        message.success(msg);
        if (skippedCount > 0) {
          notification.info({
            message: skippedCount + ' ' + B.toLowerCase() + (skippedCount > 1 ? 's' : '') + ' skipped',
            description: <div>{skippedSection}</div>,
            duration: 10,
          });
        }
      } else if (succeeded.length > 0) {
        notification.warning({
          message: succeeded.length + ' of ' + totalAttempted + ' assignments succeeded',
          description: <div>
            {verified.length > 0 ? <p>{verified.length + ' verified in Domino'}</p> : null}
            <p style={{ fontWeight: 500, marginTop: 4 }}>{'Failed (' + failed.length + '):'}</p>
            {failed.map(function(f, i) { return <p key={i} style={{ marginLeft: 8, fontSize: 12 }}>{'• ' + f.bundleName + ' / ' + f.stageName + ' -' + f.reason}</p>; })}
            {skippedSection}
            <p style={{ marginTop: 8, color: '#65657B', fontSize: 12 }}>{'Tip: Ensure the assignee is a collaborator on each ' + B.toLowerCase() + '\'s Domino project.'}</p>
          </div>,
          duration: 15,
        });
      } else if (failed.length > 0) {
        notification.error({
          message: 'All ' + failed.length + ' assignments failed',
          description: <div>
            {failed.map(function(f, i) { return <p key={i} style={{ fontSize: 12 }}>{'• ' + f.bundleName + ' / ' + f.stageName + ' -' + f.reason}</p>; })}
            {skippedSection}
            <p style={{ marginTop: 8, color: '#65657B', fontSize: 12 }}>{'Domino requires: active ' + B.toLowerCase() + ' state, and assignee must be a project collaborator.'}</p>
          </div>,
          duration: 15,
        });
      }
      setBulkAssignee(null);
      if (onRefresh) onRefresh();
    });
  }

  return <div className="bulk-action-bar">
    <span className="bulk-action-count">{count + ' ' + B.toLowerCase() + (count > 1 ? 's' : '') + ' selected'}</span>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <Select
        size="small"
        value={bulkStage}
        style={{ minWidth: 150 }}
        options={stageOptions}
        onChange={setBulkStage}
      />
      <Select
        size="small"
        placeholder="Assign to..."
        value={bulkAssignee || undefined}
        style={{ minWidth: 180 }}
        showSearch={true}
        allowClear={true}
        options={memberOptions}
        onChange={setBulkAssignee}
        optionFilterProp="label"
      />
      <Button
        size="small" type="primary"
        disabled={!bulkAssignee || bulkLoading}
        loading={bulkLoading}
        onClick={handleBulkAssign}
      >{'Assign'}</Button>
      <Button size="small" type="link" onClick={onClear} style={{ color: color.textSecondary }}>{'Clear'}</Button>
    </div>
  </div>;
}

export default BulkActionBar;
