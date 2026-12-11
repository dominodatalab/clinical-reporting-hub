import { useState, useMemo } from 'react';
import { Button, Table, Tag, Drawer, Tooltip, Select, Steps, Upload, Collapse, Divider, Alert, Progress, Result, message } from 'antd';
import type { UploadFile } from 'antd';
import { InboxOutlined as InboxOutlinedIcon, DownloadOutlined as DownloadOutlinedIcon } from '@ant-design/icons';
import type { ComponentType, CSSProperties } from 'react';
import { DEFAULT_TERMS } from '../constants';
import { capFirst } from '../utils/format';
import { createBundle } from '../api/clients/governance';
import type { PolicyOverview, Project, Bundle, Terms } from '../types/domino';

const InboxOutlined = InboxOutlinedIcon as unknown as ComponentType<{ style?: CSSProperties }>;
const DownloadOutlined = DownloadOutlinedIcon as unknown as ComponentType<{ style?: CSSProperties }>;

interface CSVUploadDrawerProps {
  visible?: boolean;
  onClose: () => void;
  policies?: PolicyOverview[];
  projects?: Project[];
  bundles?: Bundle[];
  connected?: boolean;
  onComplete?: () => void;
  terms?: Terms;
}

type CsvRow = Record<string, string> & { _rowNum: number };
type Mapping = Record<string, string>;

interface ResolveResult {
  id?: string | null;
  name?: string;
  match: string;
  candidates?: Array<PolicyOverview | Project>;
}

interface PreviewRow {
  _rowNum: number;
  name: string;
  policyName: string;
  policyId: string | null;
  policyMatch: string | null;
  projectName: string;
  projectId: string | null;
  projectMatch: string | null;
  _status: string;
  _statusMsg: string;
  _valid: boolean;
  _isDuplicate: string | boolean | undefined;
}

interface UploadError {
  row: number;
  name: string;
  error: string;
}

interface UploadProgress {
  done: number;
  total: number;
  errors: UploadError[];
}

function CSVUploadDrawer(props: CSVUploadDrawerProps) {
  const visible = props.visible;
  const onClose = props.onClose;
  const policies = props.policies || [];
  const projects = props.projects || [];
  const bundles = props.bundles || [];
  const connected = props.connected;
  const onComplete = props.onComplete;
  const terms = props.terms || DEFAULT_TERMS;
  const B = capFirst(terms.bundle);

  const _step = useState<number>(0); const step = _step[0]; const setStep = _step[1]; // 0=upload, 1=map, 2=preview, 3=uploading, 4=done
  const _file = useState<File | null>(null); const setCsvFile = _file[1];
  const _rows = useState<CsvRow[]>([]); const csvRows = _rows[0]; const setCsvRows = _rows[1];
  const _headers = useState<string[]>([]); const csvHeaders = _headers[0]; const setCsvHeaders = _headers[1];
  const _mapping = useState<Mapping>({}); const mapping = _mapping[0]; const setMapping = _mapping[1];
  const _defaultPolicy = useState<string | null>(null); const defaultPolicy = _defaultPolicy[0]; const setDefaultPolicy = _defaultPolicy[1];
  const _defaultProject = useState<string | null>(null); const defaultProject = _defaultProject[0]; const setDefaultProject = _defaultProject[1];
  const _progress = useState<UploadProgress>({ done: 0, total: 0, errors: [] }); const progress = _progress[0]; const setProgress = _progress[1];

  const REQUIRED_FIELDS: Array<{ key: string; label: string; description: string; required: boolean }> = [
    { key: 'name', label: B + ' Name', description: 'Unique name for each ' + B.toLowerCase(), required: true },
    { key: 'policyName', label: capFirst(terms.policy) + ' Name', description: capFirst(terms.policy) + ' name (or use default below)', required: false },
    { key: 'projectName', label: 'Project Name', description: 'Domino project name (or use default below)', required: false },
  ];

  function reset() {
    setStep(0); setCsvFile(null); setCsvRows([]); setCsvHeaders([]);
    setMapping({}); setDefaultPolicy(null); setDefaultProject(null);
    setProgress({ done: 0, total: 0, errors: [] });
  }

  function handleClose() {
    reset();
    onClose();
  }

  // Parse CSV
  function parseCSV(text: string) {
    const lines = text.split(/\r?\n/).filter(function(l) { return l.trim(); });
    if (lines.length < 2) { message.error('CSV must have a header row and at least one data row.'); return; }
    // Parse header
    const headers = parseCSVLine(lines[0]);
    const rows: CsvRow[] = [];
    for (let i = 1; i < lines.length; i++) {
      const vals = parseCSVLine(lines[i]);
      if (vals.length === 0 || (vals.length === 1 && !vals[0])) continue;
      const row: Record<string, string> = {};
      headers.forEach(function(h, idx) { row[h] = vals[idx] || ''; });
      const rowWithNum = row as CsvRow;
      rowWithNum._rowNum = i + 1;
      rows.push(rowWithNum);
    }
    setCsvHeaders(headers);
    setCsvRows(rows);
    // Auto-map columns by name similarity
    const autoMap: Mapping = {};
    headers.forEach(function(h) {
      const lower = h.toLowerCase().replace(/[_\s-]/g, '');
      if (lower === 'name' || lower === 'deliverablename' || lower === 'bundlename' || lower === 'evidencename') autoMap.name = h;
      else if (lower === 'policyname' || lower === 'qcplanname' || lower === 'qcplan' || lower === 'policy' || lower === 'policyid' || lower === 'qcplanid') autoMap.policyName = h;
      else if (lower === 'projectname' || lower === 'project' || lower === 'projectid') autoMap.projectName = h;
    });
    // Check for saved mapping from previous upload
    let savedMapping: Mapping | null = null;
    try { const sm = localStorage.getItem('sce_csv_column_mapping'); if (sm) savedMapping = JSON.parse(sm); } catch(e) {}
    if (savedMapping && headers.some(function(h) { return Object.values(savedMapping as Mapping).indexOf(h) >= 0; })) {
      // Saved mapping has at least one matching header -use it
      const merged: Mapping = {};
      Object.keys(savedMapping).forEach(function(k) {
        if (headers.indexOf((savedMapping as Mapping)[k]) >= 0) merged[k] = (savedMapping as Mapping)[k];
      });
      setMapping(merged);
    } else {
      setMapping(autoMap);
    }
    setStep(1);
  }

  function parseCSVLine(line: string): string[] {
    const result: string[] = []; let current = ''; let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (inQuotes) {
        if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else current += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { result.push(current.trim()); current = ''; }
        else current += ch;
      }
    }
    result.push(current.trim());
    return result;
  }

  function handleFileChange(info: { file: UploadFile }) {
    const file = info.file;
    if (file.status === 'removed') { setCsvFile(null); return; }
    const blob = (file.originFileObj || file) as unknown as File;
    setCsvFile(blob);
    const reader = new FileReader();
    reader.onload = function(e: ProgressEvent<FileReader>) { parseCSV((e.target?.result as string)); };
    reader.readAsText(blob);
  }

  // Helper: resolve a name to a policy/project ID
  function resolvePolicy(name: string): ResolveResult | null {
    if (!name) return null;
    const trimmed = name.trim().toLowerCase();
    // Exact match first
    const exact = policies.find(function(p) { return (p.name || '').toLowerCase() === trimmed; });
    if (exact) return { id: exact.id, name: exact.name, match: 'exact' };
    // Check if the input looks like an ID (contains dashes/hex pattern)
    const asId = policies.find(function(p) { return p.id === name.trim(); });
    if (asId) return { id: asId.id, name: asId.name, match: 'id' };
    // Partial/fuzzy match
    const partials = policies.filter(function(p) { return (p.name || '').toLowerCase().indexOf(trimmed) >= 0 || trimmed.indexOf((p.name || '').toLowerCase()) >= 0; });
    if (partials.length === 1) return { id: partials[0].id, name: partials[0].name, match: 'partial' };
    if (partials.length > 1) return { id: null, name: name, match: 'ambiguous', candidates: partials };
    return { id: null, name: name, match: 'none' };
  }

  function resolveProject(name: string): ResolveResult | null {
    if (!name) return null;
    const trimmed = name.trim().toLowerCase();
    const exact = projects.find(function(p) { return (p.name || '').toLowerCase() === trimmed; });
    if (exact) return { id: exact.id, name: exact.name, match: 'exact' };
    const asId = projects.find(function(p) { return p.id === name.trim(); });
    if (asId) return { id: asId.id, name: asId.name, match: 'id' };
    const partials = projects.filter(function(p) { return (p.name || '').toLowerCase().indexOf(trimmed) >= 0 || trimmed.indexOf((p.name || '').toLowerCase()) >= 0; });
    if (partials.length === 1) return { id: partials[0].id, name: partials[0].name, match: 'partial' };
    if (partials.length > 1) return { id: null, name: name, match: 'ambiguous', candidates: partials };
    return { id: null, name: name, match: 'none' };
  }

  // Existing bundle names for duplicate detection
  const existingBundleNames = useMemo<Record<string, boolean>>(function() {
    const names: Record<string, boolean> = {};
    (bundles || []).forEach(function(b) { if (b.name) names[b.name.trim().toLowerCase()] = true; });
    return names;
  }, [bundles]);

  // Preview data with name resolution
  const previewRows = useMemo<PreviewRow[]>(function() {
    return csvRows.map(function(r): PreviewRow {
      const name = mapping.name ? (r[mapping.name] || '').trim() : '';
      const policyInput = mapping.policyName ? (r[mapping.policyName] || '').trim() : '';
      const projectInput = mapping.projectName ? (r[mapping.projectName] || '').trim() : '';

      // Resolve policy: from CSV column, or from default (which is already an ID)
      let policyResult: ResolveResult | null = null;
      let resolvedPolicyId: string | null = null;
      let policyDisplay = '';
      if (policyInput) {
        policyResult = resolvePolicy(policyInput);
        resolvedPolicyId = policyResult ? (policyResult.id ?? null) : null;
        policyDisplay = policyResult ? (policyResult.match === 'exact' || policyResult.match === 'id' || policyResult.match === 'partial' ? (policyResult.name || '') : policyInput) : policyInput;
      } else if (defaultPolicy) {
        resolvedPolicyId = defaultPolicy;
        const dp = policies.find(function(p) { return p.id === defaultPolicy; });
        policyDisplay = dp ? (dp.name || '') : defaultPolicy;
        policyResult = { match: 'default' };
      }

      // Resolve project
      let projectResult: ResolveResult | null = null;
      let resolvedProjectId: string | null = null;
      let projectDisplay = '';
      if (projectInput) {
        projectResult = resolveProject(projectInput);
        resolvedProjectId = projectResult ? (projectResult.id ?? null) : null;
        projectDisplay = projectResult ? (projectResult.match === 'exact' || projectResult.match === 'id' || projectResult.match === 'partial' ? (projectResult.name || '') : projectInput) : projectInput;
      } else if (defaultProject) {
        resolvedProjectId = defaultProject;
        const dpr = projects.find(function(p) { return p.id === defaultProject; });
        projectDisplay = dpr ? (dpr.name || '') : defaultProject;
        projectResult = { match: 'default' };
      }

      // Duplicate check
      const isDuplicate = name && existingBundleNames[name.toLowerCase()];

      // Determine status
      let status = 'valid';
      let statusMsg = '';
      if (!name) { status = 'error'; statusMsg = 'Missing name'; }
      else if (isDuplicate) { status = 'duplicate'; statusMsg = 'Already exists, will be skipped'; }
      else if (!resolvedPolicyId && !policyInput && !defaultPolicy) { status = 'error'; statusMsg = 'No ' + terms.policy + ' specified'; }
      else if (policyResult && policyResult.match === 'none') { status = 'error'; statusMsg = terms.policy + ' "' + policyInput + '" not found'; }
      else if (policyResult && policyResult.match === 'ambiguous') { status = 'error'; statusMsg = 'Multiple ' + terms.policy + ' matches for "' + policyInput + '"'; }
      else if (!resolvedProjectId && !projectInput && !defaultProject) { status = 'error'; statusMsg = 'No project specified'; }
      else if (projectResult && projectResult.match === 'none') { status = 'error'; statusMsg = 'Project "' + projectInput + '" not found'; }
      else if (projectResult && projectResult.match === 'ambiguous') { status = 'error'; statusMsg = 'Multiple project matches for "' + projectInput + '"'; }

      return {
        _rowNum: r._rowNum,
        name: name,
        policyName: policyDisplay,
        policyId: resolvedPolicyId,
        policyMatch: policyResult ? policyResult.match : null,
        projectName: projectDisplay,
        projectId: resolvedProjectId,
        projectMatch: projectResult ? projectResult.match : null,
        _status: status,
        _statusMsg: statusMsg,
        _valid: status === 'valid',
        _isDuplicate: isDuplicate,
      };
    });
  }, [csvRows, mapping, defaultPolicy, defaultProject, policies, projects, existingBundleNames]);

  // Validation summary
  const validationErrors = useMemo<string[]>(function() {
    if (step < 2) return [];
    const errors: string[] = [];
    if (!mapping.name) { errors.push('Must map a column to "' + B + ' Name".'); }
    if (!mapping.policyName && !defaultPolicy) { errors.push('Must map a "' + capFirst(terms.policy) + ' Name" column or select a default ' + capFirst(terms.policy) + '.'); }
    if (!mapping.projectName && !defaultProject) { errors.push('Must map a "Project Name" column or select a default Project.'); }
    if (mapping.name) {
      const emptyNames = csvRows.filter(function(r) { return !r[mapping.name] || !r[mapping.name].trim(); });
      if (emptyNames.length > 0) errors.push(emptyNames.length + ' row(s) have empty names.');
    }
    const dupes = previewRows.filter(function(r) { return r._isDuplicate; });
    if (dupes.length > 0) errors.push(dupes.length + ' row(s) are duplicates of existing ' + B.toLowerCase() + 's and will be skipped.');
    const unresolved = previewRows.filter(function(r) { return r._status === 'error' && !r._isDuplicate && r.name; });
    if (unresolved.length > 0) errors.push(unresolved.length + ' row(s) have unresolved names. Check the status column below.');
    return errors;
  }, [step, mapping, defaultPolicy, defaultProject, csvRows, previewRows]);

  // Upload function -1-by-1 with concurrency control
  function startUpload() {
    if (!connected) {
      message.warning('Not connected to Domino. Connect to an instance to upload.');
      return;
    }
    const validRows = previewRows.filter(function(r) { return r._valid; });
    if (validRows.length === 0) { message.error('No valid rows to upload.'); return; }
    setStep(3);
    setProgress({ done: 0, total: validRows.length, errors: [] });

    let idx = 0;
    const errors: UploadError[] = [];
    const CONCURRENCY = 3;

    function uploadNext() {
      if (idx >= validRows.length) {
        if (idx === validRows.length) {
          setStep(4);
          setProgress(function(p) { return Object.assign({}, p, { errors: errors }); });
          if (onComplete) onComplete();
        }
        return;
      }
      const row = validRows[idx++];
      const body = { name: row.name.trim(), policyId: row.policyId, projectId: row.projectId };
      createBundle(body)
        .then(function() {
          setProgress(function(p) { return Object.assign({}, p, { done: p.done + 1 }); });
        })
        .catch(function(err: unknown) {
          errors.push({ row: row._rowNum, name: row.name, error: ((err as { message?: string })?.message) || String(err) });
          setProgress(function(p) { return Object.assign({}, p, { done: p.done + 1, errors: errors.slice() }); });
        })
        .then(uploadNext);
    }

    for (let c = 0; c < Math.min(CONCURRENCY, validRows.length); c++) { uploadNext(); }
  }

  const policyOptions = policies.map(function(p) { return { label: p.name || p.id, value: p.id }; });
  const projectOptions = projects.map(function(p) { return { label: p.name || p.id, value: p.id }; });
  const headerOptions = [{ label: '(Do not map)', value: '' }].concat(csvHeaders.map(function(h) { return { label: h, value: h }; }));

  // Download a blank CSV template with correct headers
  function downloadTemplate() {
    const csv = 'name,policyName,projectName\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'deliverable_upload_template.csv'; a.click();
    URL.revokeObjectURL(url);
  }

  const steps = [
    { title: 'Upload' },
    { title: 'Map Columns' },
    { title: 'Preview' },
    { title: 'Uploading' },
    { title: 'Done' },
  ];

  return <Drawer
    title={'Import ' + B + 's from CSV'}
    open={visible}
    onClose={handleClose}
    width={720}
    destroyOnClose={true}
    footer={step === 1 ? <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
      <Button onClick={function() { setStep(0); reset(); }}>Back</Button>
      <Button type="primary" onClick={function() { try { localStorage.setItem('sce_csv_column_mapping', JSON.stringify(mapping)); } catch(e) {} setStep(2); }}>Next: Preview</Button>
    </div> : step === 2 ? <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
      <Button onClick={function() { setStep(1); }}>Back</Button>
      <Button type="primary" disabled={previewRows.filter(function(r) { return r._valid; }).length === 0} onClick={startUpload}>
        {'Upload ' + previewRows.filter(function(r) { return r._valid; }).length + ' ' + B + 's'}</Button>
    </div> : null}
  >
    {/* Steps indicator */}
    <Steps current={step} size="small" items={steps} style={{ marginBottom: 20 }} />

    {/* Step 0: Upload file */}
    {step === 0 ? <div>
      <Upload.Dragger
        name="file"
        accept=".csv,.tsv"
        maxCount={1}
        beforeUpload={function() { return false; }}
        onChange={handleFileChange}
        showUploadList={true}
      >
        <p className="ant-upload-drag-icon">
          {InboxOutlined ? <InboxOutlined style={{ fontSize: 48, color: '#543FDE' }} /> : <span style={{ fontSize: 36 }}>{'📁'}</span>}
        </p>
        <p className="ant-upload-text">Click or drag a CSV file here</p>
        <p className="ant-upload-hint">{'The file should have a header row. Each row will create one ' + B.toLowerCase() + '.'}</p>
      </Upload.Dragger>
      {/* Quick actions */}
      <div style={{ marginTop: 16, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button size="small" onClick={downloadTemplate}
          icon={DownloadOutlined ? <DownloadOutlined /> : null}
        >Download Template</Button>
      </div>
      <div style={{ marginTop: 16 }}>
        <Collapse items={[{
          key: 'template',
          label: 'CSV Template & Requirements',
          children: <div>
            <p style={{ fontSize: 12, color: '#65657B' }}>Required columns:</p>
            <ul style={{ fontSize: 12, color: '#65657B', paddingLeft: 20 }}>
              <li><strong>name</strong>{': Unique name for each ' + B.toLowerCase()}</li>
              <li><strong>policyName</strong>{': ' + capFirst(terms.policy) + ' name (or set a default during mapping)'}</li>
              <li><strong>projectName</strong>: Domino project name (or set a default during mapping)</li>
            </ul>
            <p style={{ fontSize: 12, color: '#65657B', marginTop: 8 }}>{'Names are matched against existing ' + terms.policy.toLowerCase() + 's and projects. Duplicates of existing ' + B.toLowerCase() + 's are flagged and skipped.'}</p>
            <p style={{ fontSize: 12, color: '#8F8FA3', marginTop: 8 }}>Example CSV:</p>
            <pre style={{ fontSize: 11, background: '#F5F5F5', padding: 8, borderRadius: 4 }}>
              {'name,policyName,projectName\n"ADAE Q1 2026","ADaM QC Plan - High Risk","My Project"\n"ADSL Q1 2026","ADaM QC Plan - High Risk","My Project"'}
            </pre>
          </div>
        }]} />
      </div>
    </div> : null}

    {/* Step 1: Column mapping */}
    {step === 1 ? <div>
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Tag color="blue">{csvRows.length + ' rows found'}</Tag>
        <Tag>{csvHeaders.length + ' columns'}</Tag>
        {(function() { try { return localStorage.getItem('sce_csv_column_mapping') ? <Tag color="green">Using saved column mapping</Tag> : null; } catch(e) { return null; } })()}
      </div>
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#2E2E38' }}>Map your CSV columns to fields:</div>
      {REQUIRED_FIELDS.map(function(field) {
        return <div key={field.key} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <div style={{ width: 130, fontSize: 12, fontWeight: 500 }}>
            {field.label}
            {field.required ? <span style={{ color: '#C20A29' }}> *</span> : null}
          </div>
          <Select
            placeholder="Select CSV column..."
            value={mapping[field.key] || undefined}
            onChange={function(val: string) {
              setMapping(function(prev) {
                const next = Object.assign({}, prev);
                if (val) next[field.key] = val; else delete next[field.key];
                return next;
              });
            }}
            options={headerOptions}
            allowClear={true}
            style={{ width: 220 }}
            size="small"
          />
          <span style={{ fontSize: 11, color: '#8F8FA3' }}>{field.description}</span>
        </div>;
      })}
      <Divider />
      <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12, color: '#2E2E38' }}>Default values (used when column is not mapped or name is empty):</div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div style={{ width: 150, fontSize: 12, fontWeight: 500 }}>{'Default ' + capFirst(terms.policy)}</div>
        <Select
          placeholder="Search by name..."
          value={defaultPolicy || undefined}
          onChange={setDefaultPolicy}
          options={policyOptions}
          showSearch={true}
          optionFilterProp="label"
          allowClear={true}
          style={{ width: 320 }}
          size="small"
        />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
        <div style={{ width: 150, fontSize: 12, fontWeight: 500 }}>Default Project</div>
        <Select
          placeholder="Search by name..."
          value={defaultProject || undefined}
          onChange={setDefaultProject}
          options={projectOptions}
          showSearch={true}
          optionFilterProp="label"
          allowClear={true}
          style={{ width: 320 }}
          size="small"
        />
      </div>
      <Divider />
      <div style={{ fontSize: 12, fontWeight: 500, marginBottom: 8 }}>Sample data (first 3 rows):</div>
      <Table
        dataSource={csvRows.slice(0, 3)}
        columns={csvHeaders.map(function(h) {
          return { title: h, dataIndex: h, key: h, ellipsis: true, width: 120 };
        })}
        rowKey="_rowNum"
        size="small"
        pagination={false}
        scroll={{ x: csvHeaders.length * 120 }}
      />
    </div> : null}

    {/* Step 2: Preview */}
    {step === 2 ? <div>
      {validationErrors.length > 0
        ? <Alert
            type="error"
            showIcon={true}
            style={{ marginBottom: 16 }}
            message="Validation Errors"
            description={<ul style={{ margin: 0, paddingLeft: 16 }}>
              {validationErrors.map(function(e, i) { return <li key={i}>{e}</li>; })}
            </ul>}
          />
        : <Alert
            type={previewRows.some(function(r) { return r._isDuplicate; }) ? 'warning' : 'success'}
            showIcon={true}
            style={{ marginBottom: 16 }}
            message={previewRows.filter(function(r) { return r._valid; }).length + ' of ' + previewRows.length + ' rows ready to upload' +
              (previewRows.filter(function(r) { return r._isDuplicate; }).length > 0
                ? ' (' + previewRows.filter(function(r) { return r._isDuplicate; }).length + ' duplicates will be skipped)'
                : '')}
          />}
      {!connected ? <Alert type="warning" showIcon={true} style={{ marginBottom: 16 }}
        message={'Not connected to Domino: upload is disabled. Connect to an instance to create ' + B.toLowerCase() + 's.'} /> : null}
      <Table
        dataSource={previewRows}
        columns={[
          { title: 'Row', dataIndex: '_rowNum', key: 'row', width: 50 },
          { title: B + ' Name', dataIndex: 'name', key: 'name', ellipsis: true,
            render: function(t: string, r: PreviewRow) {
              return r._isDuplicate
                ? <span>{t}{' '}<Tag color="orange" style={{ fontSize: 10 }}>Duplicate</Tag></span>
                : t;
            } },
          { title: capFirst(terms.policy), dataIndex: 'policyName', key: 'policy', ellipsis: true, width: 200,
            render: function(t: string, r: PreviewRow) {
              if (!t) return <span style={{ color: '#C20A29' }}>Not set</span>;
              const matchColor = r.policyMatch === 'exact' || r.policyMatch === 'id' ? 'green' : r.policyMatch === 'partial' ? 'blue' : r.policyMatch === 'default' ? 'default' : 'red';
              const matchLabel = r.policyMatch === 'exact' ? 'Matched' : r.policyMatch === 'id' ? 'ID' : r.policyMatch === 'partial' ? 'Partial' : r.policyMatch === 'default' ? 'Default' : r.policyMatch === 'ambiguous' ? 'Ambiguous' : 'Not found';
              return <span>{t}{' '}<Tag color={matchColor} style={{ fontSize: 9 }}>{matchLabel}</Tag></span>;
            } },
          { title: 'Project', dataIndex: 'projectName', key: 'project', ellipsis: true, width: 200,
            render: function(t: string, r: PreviewRow) {
              if (!t) return <span style={{ color: '#C20A29' }}>Not set</span>;
              const matchColor = r.projectMatch === 'exact' || r.projectMatch === 'id' ? 'green' : r.projectMatch === 'partial' ? 'blue' : r.projectMatch === 'default' ? 'default' : 'red';
              const matchLabel = r.projectMatch === 'exact' ? 'Matched' : r.projectMatch === 'id' ? 'ID' : r.projectMatch === 'partial' ? 'Partial' : r.projectMatch === 'default' ? 'Default' : r.projectMatch === 'ambiguous' ? 'Ambiguous' : 'Not found';
              return <span>{t}{' '}<Tag color={matchColor} style={{ fontSize: 9 }}>{matchLabel}</Tag></span>;
            } },
          { title: 'Status', key: 'status', width: 120, align: 'center',
            render: function(_: unknown, r: PreviewRow) {
              if (r._isDuplicate) return <Tooltip title={r._statusMsg}><Tag color="orange">Skip</Tag></Tooltip>;
              if (r._valid) return <Tag color="green">Ready</Tag>;
              return <Tooltip title={r._statusMsg}><Tag color="red">Error</Tag></Tooltip>;
            } },
        ]}
        rowKey="_rowNum"
        size="small"
        pagination={{ pageSize: 10, size: 'small' }}
      />
    </div> : null}

    {/* Step 3: Uploading */}
    {step === 3 ? <div style={{ textAlign: 'center', padding: '40px 0' }}>
      <Progress
        type="circle"
        percent={progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0}
        format={function() { return progress.done + ' / ' + progress.total; }}
      />
      <div style={{ marginTop: 16, fontSize: 14, color: '#65657B' }}>
        {'Creating ' + B.toLowerCase() + 's... Please do not close this drawer.'}
      </div>
      {progress.errors.length > 0
        ? <div style={{ marginTop: 12 }}>
            <Tag color="red">{progress.errors.length + ' error' + (progress.errors.length !== 1 ? 's' : '')}</Tag>
          </div>
        : null}
    </div> : null}

    {/* Step 4: Done */}
    {step === 4 ? <div style={{ textAlign: 'center', padding: '40px 0' }}>
      <Result
        status={progress.errors.length === 0 ? 'success' : 'warning'}
        title={progress.errors.length === 0
          ? 'All ' + progress.total + ' ' + B.toLowerCase() + 's created successfully!'
          : (progress.total - progress.errors.length) + ' of ' + progress.total + ' created'}
        subTitle={progress.errors.length > 0
          ? progress.errors.length + ' failed, see details below'
          : 'You can now find them in the Clinical Reporting Hub.'}
        extra={[
          <Button key="close" type="primary" onClick={handleClose}>Close</Button>,
          <Button key="again" onClick={reset}>Upload More</Button>,
        ]}
      />
      {progress.errors.length > 0
        ? <div style={{ textAlign: 'left', marginTop: 16 }}>
            <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8 }}>Failed rows:</div>
            <Table
              dataSource={progress.errors}
              columns={[
                { title: 'Row', dataIndex: 'row', key: 'row', width: 50 },
                { title: 'Name', dataIndex: 'name', key: 'name' },
                { title: 'Error', dataIndex: 'error', key: 'error', ellipsis: true },
              ]}
              rowKey="row"
              size="small"
              pagination={false}
            />
          </div>
        : null}
    </div> : null}
  </Drawer>;
}

export default CSVUploadDrawer;
