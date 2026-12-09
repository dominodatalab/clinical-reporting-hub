import type { ReactNode } from 'react';
import { useState } from 'react';
import { Tooltip, Button } from 'antd';
import { SettingOutlined as SettingOutlinedIcon } from '@ant-design/icons';
import { color, ref } from '../theme';

// @ant-design/icons 5.2 typings against @types/react 18.3 mark pointer-capture
// handlers as required; re-type as a props-less component for JSX usage.
const SettingOutlined = SettingOutlinedIcon as unknown as React.ComponentType;

// ── Column Visibility Dropdown ────────────────────────────────
interface ColumnDef {
  key: string;
  title?: ReactNode;
}

interface ColumnVisibilityDropdownProps {
  columns: ColumnDef[];
  hiddenKeys: string[];
  onToggle: (key: string) => void;
  iconOnly?: boolean;
}

function ColumnVisibilityDropdown(props: ColumnVisibilityDropdownProps) {
  const columns = props.columns; // [{ key, title }]
  const hiddenKeys = props.hiddenKeys; // Set or array
  const onToggle = props.onToggle; // function(key)

  const _vis = useState<boolean>(false); const menuOpen = _vis[0]; const setMenuOpen = _vis[1];

  return (
    <div style={{ position: 'relative', display: 'inline-block' }}>
      {props.iconOnly
        ? (
          <Tooltip title="Manage columns">
            <Button
              icon={<SettingOutlined />}
              onClick={function () { setMenuOpen(!menuOpen); }}
            />
          </Tooltip>
        )
        : (
          <Button
            size="small"
            type="default"
            onClick={function () { setMenuOpen(!menuOpen); }}
            style={{ fontSize: 11 }}
            title="Show/hide columns"
          >{'☰ Columns'}</Button>
        )}
      {menuOpen
        ? (
          <div
            className="column-visibility-menu"
            style={{
              position: 'absolute', top: '100%', right: 0, zIndex: 1050,
              background: '#fff', border: '1px solid #E0E0E0', borderRadius: 6,
              padding: '8px 0', minWidth: 180, boxShadow: '0 4px 12px rgba(0,0,0,0.12)',
            }}
          >
            <div style={{ padding: '4px 12px 8px', fontSize: 11, color: '#8F8FA3', fontWeight: 600, borderBottom: `1px solid ${color.borderDivider}` }}>{'Toggle Columns'}</div>
            {columns.map(function (col: ColumnDef) {
              const isHidden = hiddenKeys.indexOf(col.key) >= 0;
              return (
                <label
                  key={col.key}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 8, padding: '6px 12px', cursor: 'pointer',
                    fontSize: 12, color: '#2E2E38',
                  }}
                  onMouseEnter={function (e: React.MouseEvent<HTMLLabelElement>) { e.currentTarget.style.background = ref.neutralLight[300]; }}
                  onMouseLeave={function (e: React.MouseEvent<HTMLLabelElement>) { e.currentTarget.style.background = ''; }}
                >
                  <input
                    type="checkbox"
                    checked={!isHidden}
                    onChange={function () { onToggle(col.key); }}
                    style={{ accentColor: '#543FDE' }}
                  />
                  {typeof col.title === 'string' ? col.title : col.key}
                </label>
              );
            })}
            <div
              style={{ padding: '6px 12px', borderTop: `1px solid ${color.borderDivider}`, marginTop: 4 }}
            >
              <a
                style={{ fontSize: 11, color: '#543FDE', cursor: 'pointer' }}
                onClick={function () { setMenuOpen(false); }}
              >{'Close'}</a>
            </div>
          </div>
        )
        : null}
    </div>
  );
}

export default ColumnVisibilityDropdown;
