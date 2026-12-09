import type { ReactElement, CSSProperties } from 'react';
import { Radio, Checkbox, Input, Select } from 'antd';
import dayjs from 'dayjs';
import type { EvidenceArtifact } from '../types/domino';
import { isAgentPopulated, isAgentAuthored } from '../utils/agent';
import { color } from '../theme';

// Extra fields carried on an artifact's `details` for editable form fields.
// These come from arbitrary artifact configuration, so options are loosely typed.
interface FieldDetails {
  label?: string;
  name?: string;
  type?: string;
  options?: Array<string | { value?: any; label?: any }>;
  height?: number;
  placeholder?: string;
  helpText?: string;
}

interface EvidenceFieldProps {
  artifact: EvidenceArtifact;
  value?: any;
  onChange: (value: any) => void;
  submittedBy?: string;
  submittedAt?: string;
  flash?: boolean;
}

// One editable field for a regular artifact (text/textarea/radio/checkbox).
function EvidenceField(props: EvidenceFieldProps) {
  const art = props.artifact;
  const details = (art.details || {}) as FieldDetails;
  const label = details.label || details.name || '';
  const type = details.type || 'text';
  const currentValue = props.value;
  const onChange = props.onChange;

  let inputEl: ReactElement;
  if (type === 'radio') {
    const opts = (details.options || ['Yes', 'No']).map(function(o) {
      const v = typeof o === 'string' ? o : (o.value != null ? o.value : o.label);
      const lbl = typeof o === 'string' ? o : (o.label || o.value);
      return { label: lbl, value: v };
    });
    inputEl = <Radio.Group
      size="small" value={currentValue != null ? currentValue : undefined}
      options={opts} onChange={function(e) { onChange(e.target.value); }}
    />;
  } else if (type === 'checkbox') {
    const copts = (details.options || []).map(function(o) {
      const v = typeof o === 'string' ? o : (o.value != null ? o.value : o.label);
      const lbl = typeof o === 'string' ? o : (o.label || o.value);
      return { label: lbl, value: v };
    });
    inputEl = <Checkbox.Group
      value={Array.isArray(currentValue) ? currentValue : []}
      options={copts} onChange={function(vals) { onChange(vals); }}
    />;
  } else if (type === 'textarea') {
    inputEl = <Input.TextArea
      size="small" autoSize={{ minRows: details.height || 2, maxRows: Math.max((details.height || 2) + 4, 8) }}
      value={currentValue || ''} onChange={function(e) { onChange(e.target.value); }}
      placeholder={details.placeholder || 'Enter response…'}
    />;
  } else if (type === 'select') {
    const sopts = (details.options || []).map(function(o) {
      const v = typeof o === 'string' ? o : (o.value != null ? o.value : o.label);
      const lbl = typeof o === 'string' ? o : (o.label || o.value);
      return { label: lbl, value: v };
    });
    inputEl = <Select
      size="small" style={{ width: '100%' }}
      value={currentValue != null ? currentValue : undefined}
      options={sopts} onChange={function(v) { onChange(v); }} allowClear
    />;
  } else {
    inputEl = <Input
      size="small" value={currentValue || ''}
      onChange={function(e) { onChange(e.target.value); }}
      placeholder={details.placeholder || ''}
    />;
  }

  const agentic = isAgentPopulated(art) || isAgentAuthored(props.submittedBy);
  const hasValue = currentValue != null && currentValue !== '' && !(Array.isArray(currentValue) && !currentValue.length);
  const wrapStyle: CSSProperties = agentic && hasValue
    ? {
        padding: '10px 12px', margin: '4px 0', borderRadius: 6,
        background: 'linear-gradient(135deg, rgba(84,63,222,0.04) 0%, rgba(232,53,167,0.04) 100%)',
        border: `1px solid ${color.borderBrand}`,
      }
    : { padding: '10px 4px', borderBottom: `1px solid ${color.borderDivider}` };
  return (
    <div style={wrapStyle} className={props.flash ? 'evidence-field-flash' : ''}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <span style={{ fontSize: 12, fontWeight: 500, color: '#2E2E38', lineHeight: 1.4 }}>
          {label}
          {(art as { required?: boolean }).required ? <span style={{ color: '#C20A29', marginLeft: 3 }} title="Required">*</span> : null}
        </span>
        {agentic && hasValue
          ? <span style={{ fontSize: 9, fontWeight: 600, color: '#543FDE', background: '#FFFFFF', border: `1px solid ${color.borderBrand}`, borderRadius: 10, padding: '1px 7px', letterSpacing: '0.04em', textTransform: 'uppercase' }}>✨ Agent</span>
          : null}
      </div>
      {details.helpText
        ? <div style={{ fontSize: 10.5, color: agentic ? color.accentPurple : '#8F8FA3', marginBottom: 6, fontStyle: agentic ? 'italic' : 'normal' }}>{details.helpText}</div>
        : null}
      {inputEl}
      {props.submittedAt
        ? <div style={{ fontSize: 10, color: color.textDisabled, marginTop: 4 }}>
            {'Last saved ' + dayjs(props.submittedAt).fromNow() + (props.submittedBy ? ' by ' + props.submittedBy : '')}
          </div>
        : null}
    </div>
  );
}

export default EvidenceField;
