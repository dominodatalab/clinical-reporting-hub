import type { ReactNode } from 'react';

// ── Empty State ─────────────────────────────────────────────────
interface EmptyStateProps {
  icon?: ReactNode;
  text?: ReactNode;
  sub?: ReactNode;
}

function EmptyState(props: EmptyStateProps) {
  return (
    <div className="empty-state">
      <div className="empty-state-icon">{props.icon || '☶'}</div>
      <div className="empty-state-text">{props.text || 'No data'}</div>
      {props.sub ? <div className="empty-state-sub">{props.sub}</div> : null}
    </div>
  );
}

export default EmptyState;
