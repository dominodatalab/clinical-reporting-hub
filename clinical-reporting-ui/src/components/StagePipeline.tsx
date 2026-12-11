import type { MouseEvent } from 'react';
import { Popover } from 'antd';
import type { Bundle, Finding } from '../types/domino';
import { getBundleStageNames, deriveBundleStageIndex } from '../utils/bundle';
import StagePopoverContent from './StagePopoverContent';

//  COMPONENT: Stage Pipeline (HTML dots with click-to-popover)
// ═══════════════════════════════════════════════════════════════
interface StagePipelineProps {
  bundle: Bundle;
  onFindingsClick?: (bundle: Bundle) => void;
  onSelectBundle?: (bundle: Bundle, view?: string | { view?: string; stage?: string }) => void;
}

function StagePipeline(props: StagePipelineProps) {
  const bundle = props.bundle;
  const onFindingsClick = props.onFindingsClick;
  const onSelectBundle = props.onSelectBundle;
  const stageNames = getBundleStageNames(bundle);
  if (stageNames.length === 0) return <span style={{ color: '#8F8FA3', fontSize: 12 }}>No stages</span>;
  const currentIdx = deriveBundleStageIndex(bundle);
  const isComplete = bundle.state === 'Complete';
  const hasOpenFindings = bundle._findings && bundle._findings.some(function(f: Finding) {
    return f.status !== 'Done' && f.status !== 'WontDo';
  });

  // Progress fraction for the mini label
  const completedCount = isComplete ? stageNames.length : currentIdx;
  const progressLabel = isComplete ? 'Done' : completedCount + '/' + stageNames.length;

  return (
    <div className="stage-pipeline-wrapper" onClick={function(e) { e.stopPropagation(); }}>
      <div className="stage-pipeline-row">
        {stageNames.map(function(name: string, j: number) {
          let dotState: string;
          if (isComplete || j < currentIdx) dotState = 'completed';
          else if (j === currentIdx) dotState = hasOpenFindings ? 'blocked' : 'active';
          else dotState = 'pending';

          const isLast = j === stageNames.length - 1;
          const lineState = (isComplete || j < currentIdx) ? 'completed' : 'pending';

          const popContent = (
            <StagePopoverContent
              bundle={bundle} stageIdx={j} stageName={name} dotState={dotState}
              onFindingsClick={onFindingsClick}
              onClose={function() {}}
            />
          );

          // Clicking a dot opens the drawer on the Evidence tab AND
          // expands the clicked stage (collapsing the rest). The initial
          // view argument can be a plain string (legacy callers like the
          // bundle name link) or an object carrying a stage name.
          const openEvidence = function(e: MouseEvent<HTMLDivElement>) {
            e.stopPropagation();
            if (onSelectBundle) onSelectBundle(bundle, { view: 'evidence', stage: name });
          };

          return (
            <div key={j} className="stage-pip-item">
              <Popover
                content={popContent}
                trigger="hover"
                mouseEnterDelay={0.15}
                mouseLeaveDelay={0.35}
                placement="bottom"
                overlayClassName="stage-popover-overlay"
                arrow={{ pointAtCenter: true }}
              >
                <div
                  className={'stage-pip-dot ' + dotState}
                  onClick={openEvidence}
                  style={{ cursor: 'pointer' }}
                  title={'Open Evidence for ' + name}
                ></div>
              </Popover>
              {!isLast
                ? <div className={'stage-pip-line ' + lineState}></div>
                : null}
            </div>
          );
        })}
      </div>
      <span className={'stage-pipeline-label ' + (isComplete ? 'done' : hasOpenFindings ? 'blocked' : '')}>{progressLabel}</span>
    </div>
  );
}

export default StagePipeline;
