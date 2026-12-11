import type { Bundle, Stage, Finding, Approval, Gate } from '../types/domino';
import { getDominoBundleUrl } from '../utils/bundle';
import { ref } from '../theme';

// ═══════════════════════════════════════════════════════════════
//  COMPONENT: Stage Popover Content (shown when clicking a stage dot)
// ═══════════════════════════════════════════════════════════════
interface StagePopoverContentProps {
  bundle: Bundle;
  stageIdx: number;
  stageName: string;
  dotState?: string;
  onFindingsClick?: (bundle: Bundle) => void;
  onClose: () => void;
}

function StagePopoverContent(props: StagePopoverContentProps) {
  const bundle = props.bundle;
  const stageIdx = props.stageIdx;
  const stageName = props.stageName;
  const dotState = props.dotState;
  const onFindingsClick = props.onFindingsClick;
  const onClose = props.onClose;

  const stageData: Stage = (bundle.stages && bundle.stages[stageIdx]) || {};
  const assignee = stageData.assignee;
  const assigneeName = assignee ? assignee.name : null;
  const dominoUrl = getDominoBundleUrl(bundle, stageName);

  // Summary counts
  const openFindings = (bundle._findings || []).filter(function (f: Finding) { return f.status !== 'Done' && f.status !== 'WontDo'; }).length;
  const totalFindings = (bundle._findings || []).length;
  const totalApprovals = (bundle._approvals || []).length;
  const approvedCount = (bundle._approvals || []).filter(function (a: Approval) { return a.status === 'Approved'; }).length;
  const totalGates = (bundle._gates || []).length;
  const openGates = (bundle._gates || []).filter(function (g: Gate) { return g.isOpen; }).length;

  const statusLabel = dotState === 'completed' ? 'Completed' : dotState === 'active' ? 'In Progress' : dotState === 'blocked' ? 'Blocked' : 'Pending';
  const statusColor = dotState === 'completed' ? '#28A464' : dotState === 'active' ? '#543FDE' : dotState === 'blocked' ? '#C20A29' : '#8F8FA3';

  return (
    <div className="stage-popover" onClick={function (e: React.MouseEvent) { e.stopPropagation(); }}>
      {/* Header */}
      <div className="stage-popover-header">
        <div className="stage-popover-dot" style={{ background: statusColor }}></div>
        <div>
          <div className="stage-popover-name">{stageName}</div>
          <div className="stage-popover-status">
            <span style={{ color: statusColor, fontWeight: 600 }}>{statusLabel}</span>
            {assigneeName
              ? <span>{' · '}{assigneeName}</span>
              : <span style={{ color: ref.yellow[700] }}>{' · Unassigned'}</span>}
          </div>
        </div>
      </div>

      {/* Evidence summary cards */}
      <div className="stage-popover-evidence">
        {(function () {
          const findingsPageUrl = getDominoBundleUrl(bundle, { findingsPage: true });
          const cardContent = [
            <div key="val" className="stage-popover-card-value" style={{ color: openFindings > 0 ? '#C20A29' : '#28A464' }}>
              {openFindings > 0 ? openFindings : '✓'}
            </div>,
            <div key="lbl" className="stage-popover-card-label">
              {openFindings > 0 ? 'Open Finding' + (openFindings > 1 ? 's' : '') : totalFindings > 0 ? 'All Resolved' : 'No Findings'}
            </div>,
          ];
          if (totalFindings > 0 && findingsPageUrl) {
            return (
              <a
                className="stage-popover-card clickable"
                href={findingsPageUrl} target="_blank" rel="noopener noreferrer"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >{cardContent}</a>
            );
          }
          return (
            <div
              className={'stage-popover-card' + (totalFindings > 0 && onFindingsClick ? ' clickable' : '')}
              onClick={totalFindings > 0 && onFindingsClick ? function () { onClose(); onFindingsClick!(bundle); } : undefined}
            >{cardContent}</div>
          );
        })()}
        <div className="stage-popover-card">
          <div className="stage-popover-card-value" style={{ color: totalApprovals > 0 ? (approvedCount === totalApprovals ? '#28A464' : '#0070CC') : '#8F8FA3' }}>
            {totalApprovals > 0 ? approvedCount + '/' + totalApprovals : '–'}
          </div>
          <div className="stage-popover-card-label">
            {totalApprovals > 0 ? 'Approved' : 'No Approvals'}
          </div>
        </div>
        <div className="stage-popover-card">
          <div className="stage-popover-card-value" style={{ color: totalGates > 0 ? (openGates === totalGates ? '#28A464' : '#C20A29') : '#8F8FA3' }}>
            {totalGates > 0 ? openGates + '/' + totalGates : '–'}
          </div>
          <div className="stage-popover-card-label">
            {totalGates > 0 ? 'Gates Open' : 'No Gates'}
          </div>
        </div>
      </div>

      {/* Footer actions */}
      {dominoUrl
        ? <div className="stage-popover-footer">
            <a
              href={dominoUrl} target="_blank" rel="noopener noreferrer"
              className="stage-popover-link"
            >{'↗ View in Domino'}</a>
          </div>
        : null}
    </div>
  );
}

export default StagePopoverContent;
