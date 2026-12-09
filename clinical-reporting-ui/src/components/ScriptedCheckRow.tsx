import { useState, useEffect, useRef } from 'react';
import type { ReactElement } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button, Input, Spin, Tooltip } from 'antd';
import type { Bundle, EvidenceArtifact, EvidenceArtifactParam } from '../types/domino';
import type { EvidenceValue } from '../api/types/governance';
import { getJobLogs } from '../api/clients/jobs';
import type { LogsResponse } from '../api/types/jobs';
import { MONO_STACK } from '../constants';
import { color, ref } from '../theme';
import { buildJobHref } from '../utils/job';

interface ScriptedCheckRowProps {
  artifact: EvidenceArtifact;
  evidence?: EvidenceValue;
  fullBundle?: Bundle;
  running?: boolean;
  canRun?: boolean;
  disabledReason?: string;
  onRun: (params: Record<string, unknown>) => void;
  onJobFinished?: (info: { jobId?: string; status?: string }) => void;
}

// Scripted check row: shows status, params, Run button, and a
// collapsible inline log preview (Result panel).
function ScriptedCheckRow(props: ScriptedCheckRowProps) {
  const art = props.artifact;
  const details = (art.details || {}) as {
    label?: string;
    name?: string;
    description?: string;
    command?: string;
    parameters?: EvidenceArtifactParam[];
  };
  const ev: EvidenceValue = props.evidence || {};
  const evVal = ev.value as { jobId?: string; jobStatus?: string; parameters?: Record<string, unknown> } | undefined;
  const label = details.label || details.name || 'Scripted Check';

  const jobId = ev.jobId || (evVal && evVal.jobId);
  const jobStatus = ev.jobStatus || (evVal && evVal.jobStatus);
  const resolvedParams = ev.parameters || (evVal && evVal.parameters) || {};

  // Result panel: collapsed when idle, auto-expand while job is running.
  const _r = useState<boolean>(false);   const resultOpen = _r[0];     const setResultOpen = _r[1];
  // Latest log text. Kept in state (rather than read straight from the query)
  // so a momentary empty poll response doesn't blank an already-populated panel.
  const _l = useState<string>('');       const resultLogs = _l[0];     const setResultLogs = _l[1];
  // Elapsed-time counter for the running indicator.
  const _rs = useState<number | null>(null);   const runStartedAt = _rs[0];  const setRunStartedAt = _rs[1];
  const _et = useState<number>(0);       const elapsedSec = _et[0];    const setElapsedSec = _et[1];

  function isTerminalStatus(s?: string | null) {
    if (!s) return false;
    const x = String(s).toLowerCase();
    return x === 'succeeded' || x === 'failed' || x === 'error' || x === 'stopped' || x === 'finished';
  }

  // Poll job logs/status via React Query. Enabled while the job is running (so
  // the status stays live even with the panel collapsed) or while the Result
  // panel is open (lazy-load for a finished job). refetchInterval drives the
  // 3s poll and stops once the status is terminal or the 5-minute safety
  // window elapses. retry is off so a failed poll simply retries next tick.
  const pollStartRef = useRef<number | null>(null);
  const logsQuery = useQuery<LogsResponse>({
    queryKey: ['jobLogs', jobId],
    queryFn: function () { return getJobLogs(jobId as string); },
    enabled: !!jobId && (resultOpen || !isTerminalStatus(jobStatus)),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: function (query) {
      const s = (query.state.data as LogsResponse | undefined)?.status;
      if (isTerminalStatus(s || jobStatus)) return false;
      if (pollStartRef.current == null) pollStartRef.current = Date.now();
      if (Date.now() - pollStartRef.current > 5 * 60 * 1000) return false;
      return 3000;
    },
  });

  const liveStatus = (logsQuery.data && logsQuery.data.status) || jobStatus;
  const liveJobStatus = liveStatus;
  const jobIsRunning = !!jobId && !isTerminalStatus(liveJobStatus);
  const manualFetching = logsQuery.isFetching;

  // Mirror fetched logs into state, preserving the last non-empty value.
  useEffect(function() {
    if (logsQuery.data && logsQuery.data.text) setResultLogs(logsQuery.data.text);
  }, [logsQuery.data]);
  // Surface a fetch failure in the log panel (manual refresh of a finished job).
  useEffect(function() {
    if (logsQuery.error && !jobIsRunning) {
      setResultLogs('Failed to fetch logs: ' + ((logsQuery.error as Error).message || String(logsQuery.error)));
    }
  }, [logsQuery.error, jobIsRunning]);

  // Fire onJobFinished exactly once, and only when we actually witness the
  // transition non-terminal -> terminal. A first poll that is already terminal
  // (job finished before mount) must NOT celebrate.
  const sawNonTerminalRef = useRef<boolean>(false);
  const firedFinishedRef = useRef<boolean>(false);
  useEffect(function() {
    sawNonTerminalRef.current = false;
    firedFinishedRef.current = false;
  }, [jobId]);
  useEffect(function() {
    const s = logsQuery.data && logsQuery.data.status;
    if (!jobId || !s) return;
    if (!isTerminalStatus(s)) { sawNonTerminalRef.current = true; return; }
    if (sawNonTerminalRef.current && !firedFinishedRef.current && typeof props.onJobFinished === 'function') {
      firedFinishedRef.current = true;
      props.onJobFinished({ jobId: jobId, status: s });
    }
  }, [logsQuery.data]);

  // Start the elapsed-time clock once the job is observed running.
  useEffect(function() {
    if (jobIsRunning && !runStartedAt) setRunStartedAt(Date.now());
  }, [jobIsRunning, runStartedAt]);
  // Elapsed-time ticker. Re-renders the elapsed counter every second
  // while the job is running so the indicator feels alive.
  useEffect(function() {
    if (!jobIsRunning || !runStartedAt) return;
    const iv = setInterval(function() {
      setElapsedSec(Math.floor((Date.now() - runStartedAt!) / 1000));
    }, 1000);
    return function() { clearInterval(iv); };
  }, [jobIsRunning, runStartedAt]);

  // Editable parameters
  const declared = details.parameters || [];
  const _params = useState<Record<string, unknown>>(function() {
    const seed: Record<string, unknown> = {};
    declared.forEach(function(p) {
      const n = p.name;
      if (!n) return;
      if (resolvedParams[n] != null) seed[n] = resolvedParams[n];
      else if (p.default != null) seed[n] = p.default;
      else seed[n] = '';
    });
    return seed;
  });
  const paramValues = _params[0]; const setParamValues = _params[1];

  const jobHref = buildJobHref(props.fullBundle, jobId);

  let liveStatusEl: ReactElement | null = null;
  if (liveStatus) {
    const st = String(liveStatus).toLowerCase();
    const sc = st === 'succeeded' ? '#28A464' : (st === 'failed' || st === 'error') ? '#C20A29' : '#0070CC';
    liveStatusEl = <span style={{ fontSize: 10, color: sc, fontWeight: 600, textTransform: 'uppercase' }}>{liveStatus}</span>;
  }

  return (
    <div style={{ padding: '12px', margin: '8px 0', background: '#FAFAFA', border: '1px solid #E0E0E0', borderRadius: 6 }}>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#2E2E38' }}>{'⚙ ' + label}</div>
          {details.description
            ? <div style={{ fontSize: 10.5, color: '#65657B', marginTop: 4, lineHeight: 1.4 }}>{details.description}</div>
            : null}
          {details.command
            ? <div style={{ fontSize: 12, color: ref.neutralDark[600], marginTop: 6, fontFamily: MONO_STACK, wordBreak: 'break-all', lineHeight: 1.5 }}>
                <span style={{ fontWeight: 600, fontFamily: 'Inter, sans-serif', color: '#65657B' }}>Script: </span>{details.command}</div>
            : null}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          {/* The button is wrapped in a span so the tooltip still fires
             when the button itself is in the disabled state (Antd swallows
             pointer events on disabled buttons in some browsers). */}
          <Tooltip
            title={props.disabledReason || (props.canRun ? 'Run this agent now' : '')}
            placement="left"
          >
            <span style={{ display: 'inline-block' }}>
              <Button
                size="small" type="primary"
                loading={props.running}
                disabled={props.running || !props.canRun}
                onClick={function() { props.onRun(paramValues); }}
              >✨ Run Agent</Button>
            </span>
          </Tooltip>
          {jobHref
            ? <a href={jobHref} target="_blank" rel="noopener noreferrer" style={{ fontSize: 10.5, color: '#543FDE' }}>{'Job ' + String(jobId).slice(-8) + ' ↗'}</a>
            : null}
          {liveStatusEl}
        </div>
      </div>
      {declared.length
        ? <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 6 }}>
            {declared.map(function(p) {
              return <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 12.5, color: ref.neutralDark[600], minWidth: 120, fontFamily: MONO_STACK, fontWeight: 500 }}>{p.name}</span>
                <Input
                  size="small" style={{ flex: 1 }}
                  value={(paramValues[p.name as string] as string) || ''}
                  placeholder={(p.default as string) || ''}
                  onChange={function(e) {
                    const v = e.target.value;
                    setParamValues(function(prev) { const next = Object.assign({}, prev); next[p.name as string] = v; return next; });
                  }}
                />
              </div>;
            })}
          </div>
        : null}
      {/* Result panel: collapsed by default; AI-populated evidence below is
         where the user's attention should be. */}
      {jobId
        ? <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid #E0E0E0' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none' }}
              onClick={function() { setResultOpen(!resultOpen); }}>
              <span style={{ fontSize: 11, fontWeight: 600, color: '#65657B' }}>
                {(resultOpen ? '▾ ' : '▸ ') + 'Result'}</span>
              <span style={{ fontSize: 10, color: '#8F8FA3' }}>
                {resultOpen ? 'click to hide' : 'view stdout / stderr'}</span>
            </div>
            {resultOpen
              ? <div style={{ marginTop: 8 }}>
                  {jobIsRunning
                    ? <div style={{
                        display: 'flex', alignItems: 'center', gap: 10,
                        padding: '8px 12px', borderRadius: 6, marginBottom: 8,
                        background: 'linear-gradient(135deg, rgba(84,63,222,0.08) 0%, rgba(232,53,167,0.08) 100%)',
                        border: `1px solid ${color.borderBrand}`,
                      }}>
                        <Spin size="small" />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 12, fontWeight: 600, color: ref.blue[800] }}>
                            {'✨ Agent is running' + (liveJobStatus ? ' (' + liveJobStatus + ')' : '')}</div>
                          <div style={{ fontSize: 11, color: '#65657B', marginTop: 1 }}>
                            {'Elapsed ' + Math.floor(elapsedSec / 60) + 'm ' + (elapsedSec % 60) + 's. Evidence will populate when the job finishes.'}</div>
                        </div>
                      </div>
                    : null}
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 10.5, marginBottom: 6 }}>
                    {jobHref
                      ? <a href={jobHref} target="_blank" rel="noopener noreferrer" style={{ color: '#543FDE' }}>Open job ↗</a>
                      : null}
                    {jobIsRunning
                      ? null
                      : <a onClick={function() { logsQuery.refetch(); }} style={{ color: '#543FDE', cursor: 'pointer' }}>{manualFetching ? 'Loading…' : '⟳ Refresh logs'}</a>}
                  </div>
                  {/* The logs box only appears once there's content, or after
                     the job finishes. While running with no output yet, the
                     banner above carries the message instead of a flickering
                     "(no logs yet)" placeholder. */}
                  {resultLogs || !jobIsRunning
                    ? <pre style={{ fontSize: 12.5, background: ref.neutralDark[800], color: ref.neutralLight[300], padding: '12px 14px', borderRadius: 6, maxHeight: 320, overflow: 'auto', whiteSpace: 'pre-wrap', wordBreak: 'break-word', margin: 0, lineHeight: 1.6, fontFamily: MONO_STACK, letterSpacing: '0.01em' }}>
                        {resultLogs || '(no output produced)'}</pre>
                    : null}
                </div>
              : null}
          </div>
        : null}
    </div>
  );
}

export default ScriptedCheckRow;
