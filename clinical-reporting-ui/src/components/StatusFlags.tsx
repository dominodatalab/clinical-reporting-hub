import { Tooltip } from 'antd';
import type { Bundle, Finding, Approval } from '../types/domino';
import { getDominoBundleUrl } from '../utils/bundle';
import { color } from '../theme';

// ═══════════════════════════════════════════════════════════════
//  COMPONENT: Status Flags (3 data-driven indicators)
// ═══════════════════════════════════════════════════════════════
interface StatusFlagsProps {
  bundle: Bundle;
  onFindingsClick?: (bundle: Bundle) => void;
}

function StatusFlags(props: StatusFlagsProps) {
  const bundle = props.bundle;
  const onFindingsClick = props.onFindingsClick;

  const openFindings = bundle._findings ? bundle._findings.filter(function (f: Finding) {
    return f.status !== 'Done' && f.status !== 'WontDo';
  }).length : 0;

  const isUnassigned = !bundle.stageAssignee || !bundle.stageAssignee.name;

  const allApproved = !!(bundle._approvals && bundle._approvals.length > 0 &&
    bundle._approvals.every(function (a: Approval) { return a.status === 'Approved'; }));

  const flags: React.ReactElement[] = [];

  if (openFindings > 0) {
    const findingsUrl = getDominoBundleUrl(bundle, { findingsPage: true });
    flags.push(
      <Tooltip key="findings" title={'Click to view ' + openFindings + ' open finding' + (openFindings > 1 ? 's' : '') + ' in Domino'}>
        {findingsUrl
          ? <a
              className="status-flag open-findings"
              href={findingsUrl} target="_blank" rel="noopener noreferrer"
              style={{ cursor: 'pointer', textDecoration: 'none' }}
              onClick={function (e: React.MouseEvent) { e.stopPropagation(); }}
            >{'⚠ ' + openFindings}</a>
          : <span
              className="status-flag open-findings"
              style={{ cursor: 'pointer' }}
              onClick={function (e: React.MouseEvent) { e.stopPropagation(); if (onFindingsClick) onFindingsClick(bundle); }}
            >{'⚠ ' + openFindings}</span>}
      </Tooltip>
    );
  }

  if (isUnassigned) {
    flags.push(
      <Tooltip key="unassigned" title="No assignee on current stage">
        <span className="status-flag unassigned">{'∅'}</span>
      </Tooltip>
    );
  }

  if (allApproved) {
    flags.push(
      <Tooltip key="approved" title="All approvals approved">
        <span className="status-flag approved">{'✓'}</span>
      </Tooltip>
    );
  }

  if (flags.length === 0) {
    return <span style={{ color: color.textDisabled, fontSize: 12 }}>{'–'}</span>;
  }

  return <div className="status-flags-row">{flags}</div>;
}

export default StatusFlags;
