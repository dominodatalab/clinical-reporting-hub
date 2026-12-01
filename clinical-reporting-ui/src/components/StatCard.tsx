import type { ReactNode, MouseEventHandler } from 'react';
import { Tooltip } from 'antd';
import { color } from '../theme';

// ── Stat Card ───────────────────────────────────────────────────
interface StatCardProps {
  onClick?: MouseEventHandler<HTMLDivElement>;
  active?: boolean;
  label?: ReactNode;
  tooltip?: ReactNode;
  color?: string;
  value?: ReactNode;
  sub?: ReactNode;
}

function StatCard(props: StatCardProps) {
  const cls = 'stat-card' + (props.onClick ? ' stat-card-clickable' : '') + (props.active ? ' stat-card-active' : '');
  const card = (
    <div className={cls} onClick={props.onClick || undefined}>
      <div className="stat-card-label">
        {props.label}
        {props.tooltip ? <span style={{ marginLeft: 4, cursor: 'help', color: color.textDisabled, fontSize: 11 }}>{'ⓘ'}</span> : null}
      </div>
      <div className={'stat-card-value ' + (props.color || '')}>{props.value}</div>
      {props.sub ? <div className="stat-card-sub">{props.sub}</div> : null}
    </div>
  );
  return props.tooltip ? <Tooltip title={props.tooltip} placement="top" overlayStyle={{ maxWidth: 280 }}>{card}</Tooltip> : card;
}

export default StatCard;
