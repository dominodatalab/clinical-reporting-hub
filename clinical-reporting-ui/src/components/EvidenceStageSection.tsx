import { useState } from 'react';
import type { ReactNode } from 'react';
import { renderInlineMd } from '../utils/markdown';
import { color, ref } from '../theme';

interface EvidenceStageSectionProps {
  defaultOpen?: boolean;
  statusColor: { bg: string; fg: string };
  statusLabel?: string;
  stageName?: ReactNode;
  guidance?: string[];
  requiredTotal: number;
  requiredFilled: number;
  assigneeNode?: ReactNode;
  assignee?: ReactNode;
  children?: ReactNode;
}

function EvidenceStageSection(props: EvidenceStageSectionProps) {
  const _o = useState<boolean>(props.defaultOpen !== false);
  const open = _o[0]; const setOpen = _o[1];
  // Guidance panel is closed by default; opens via the small
  // "ⓘ Instructions" link in the header. Lives at the top of the
  // expanded section content so it doesn't push the stage's actionable
  // content down when nobody is reading it.
  const _g = useState<boolean>(false);
  const guidanceOpen = _g[0]; const setGuidanceOpen = _g[1];
  const statusColor = props.statusColor;
  const hasGuidance = props.guidance && props.guidance.length > 0;
  // Only the ACTIVE stage is bold + dark. Done and pending stages are
  // both muted so the user's attention lands on what they need to work on.
  const isActive = (props.statusLabel || '').toLowerCase() === 'active';
  const titleColor = isActive ? '#2E2E38' : '#8F8FA3';
  const muted = !isActive;
  // Header is two stacked rows so the stage name, meta cluster, and
  // assignee picker stop fighting for one row. Row 1 stays clickable for
  // collapse; row 2 (the assignee picker) is isolated so clicking the
  // select doesn't accidentally toggle the section.
  const metaCluster = (
    <span style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
      {hasGuidance
        ? <a
            onClick={function(e) {
              e.stopPropagation();
              if (!open) setOpen(true);   // expand the section if collapsed
              setGuidanceOpen(function(prev) { return !prev; });
            }}
            style={{
              fontSize: 11, color: muted ? color.textDisabled : color.accentPurple,
              cursor: 'pointer', textDecoration: 'none',
              display: 'inline-flex', alignItems: 'center', gap: 3,
              fontWeight: 500,
            }}
            title="Stage instructions"
          >
            <span>ⓘ</span>
            <span>{guidanceOpen ? 'Hide instructions' : 'Instructions'}</span>
          </a>
        : null}
      {props.requiredTotal > 0
        ? <span
            style={{
              fontSize: 10.5,
              fontWeight: 500,
              padding: '2px 8px',
              borderRadius: 10,
              background: muted
                ? ref.neutralLight[300]
                : (props.requiredFilled === props.requiredTotal ? ref.green[100] : color.bgDanger),
              color: muted
                ? color.textTertiary
                : (props.requiredFilled === props.requiredTotal ? color.textSuccess : ref.red[800]),
              whiteSpace: 'nowrap',
            }}
            title={props.requiredFilled + ' of ' + props.requiredTotal + ' required fields completed'}
          >
            {props.requiredFilled + ' / ' + props.requiredTotal + ' required'}
          </span>
        : null}
      <span style={{ color: muted ? color.textDisabled : '#8F8FA3', fontSize: 11, transition: 'transform 0.2s', display: 'inline-block', transform: open ? 'rotate(0deg)' : 'rotate(-90deg)' }}>▼</span>
    </span>
  );

  const hasAssignee = !!props.assigneeNode || !!props.assignee;

  return (
    <div style={{ borderBottom: '1px solid #E0E0E0' }}>
      <div style={{ padding: '12px 4px 10px' }}>
        {/* Row 1: title + status (clickable for collapse) | meta cluster */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none', gap: 12 }}
          onClick={function() { setOpen(!open); }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: 14, fontWeight: isActive ? 600 : 500, color: titleColor }}>{props.stageName}</span>
            <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 8px', borderRadius: 10, textTransform: 'uppercase', letterSpacing: '0.04em', background: statusColor.bg, color: statusColor.fg }}>{props.statusLabel}</span>
          </div>
          {metaCluster}
        </div>
        {/* Row 2: assignee picker, on its own line with a small label so
           ownership feels like a real action target, not inline meta. */}
        {hasAssignee
          ? <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8, paddingTop: 8, borderTop: `1px dashed ${color.borderDivider}` }}
              onClick={function(e) { e.stopPropagation(); }}>
              <span style={{ fontSize: 10.5, color: '#8F8FA3', textTransform: 'uppercase', letterSpacing: '0.04em', fontWeight: 600 }}>Assigned to</span>
              {props.assigneeNode || <span style={{ fontSize: 12, color: muted ? color.textDisabled : '#2E2E38' }}>{props.assignee}</span>}
            </div>
          : null}
      </div>
      {open
        ? <div style={{ padding: '4px 4px 16px' }}>
            {/* Stage-instructions panel: collected guidance for the stage.
               Lives at the top of the section content, rendered with the
               existing markdown helper so formatting (bold, code, lists)
               carries over. Stays out of the way until requested via the
               Instructions link in the header. */}
            {guidanceOpen && hasGuidance
              ? <div
                  style={{
                    background: 'rgba(84,63,222,0.04)',
                    border: `1px solid ${color.borderBrand}`,
                    borderRadius: 6,
                    padding: '10px 14px',
                    marginBottom: 12,
                    color: '#2E2E38',
                    fontSize: 12, lineHeight: 1.5,
                  }}
                >
                  <div
                    style={{ fontSize: 10.5, fontWeight: 600, color: color.accentPurple, textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}
                  >
                    Stage instructions
                  </div>
                  {props.guidance!.map(function(text, i) {
                    return <div key={i} style={{ marginBottom: i < props.guidance!.length - 1 ? 10 : 0, paddingBottom: i < props.guidance!.length - 1 ? 10 : 0, borderBottom: i < props.guidance!.length - 1 ? '1px solid rgba(201,197,242,0.5)' : 'none' }}>
                      {renderInlineMd(text)}
                    </div>;
                  })}
                </div>
              : null}
            {props.children}
          </div>
        : null}
    </div>
  );
}

export default EvidenceStageSection;
