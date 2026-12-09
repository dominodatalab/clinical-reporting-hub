import { useState, useEffect, useMemo } from 'react';
import { ConfigProvider, Select, Tag, Modal, Button, Tooltip, Input, Skeleton, Result, message } from 'antd';
import { PlusOutlined } from '@ant-design/icons';
import Highcharts from 'highcharts';
import { useTerminology, useDataExplorerUrl } from './hooks/useSystem';
import { useDashboard, type DominoTag } from './hooks/useDashboard';
import { useScopeStore } from './store/scopeStore';
import { DEFAULT_TERMS } from './constants';
import { dominoTheme } from './theme';
import { capWords } from './utils/format';
import QCTrackerPage from './pages/QCTrackerPage';
import DetailDrawer from './components/DetailDrawer';
import type {
  Bundle,
  Terms,
  SelectOption,
} from './types/domino';

// @ant-design/icons components trip the onPointerEnterCapture / @types/react
// mismatch, so cast to a minimal component type (matching the convention used
// by the other converted components).
const PlusIcon = PlusOutlined as unknown as React.ComponentType<{ style?: React.CSSProperties }>;

function App() {
  const {
    bundles,
    loading,
    enriching,
    connected,
    error,
    errorStatus,
    currentUser,
    policies: livePolicies,
    projects: liveProjects,
    projectTagsMap,
    projectMembersCache,
    refresh,
  } = useDashboard();

  const [selectedBundle, setSelectedBundle] = useState<Bundle | null>(null);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [debugMode] = useState<boolean>(function () { try { return localStorage.getItem('sce_debug_mode') === 'true'; } catch (e) { return false; } });

  // ── Universal Scope Filters ──────────────────────────────────
  // Filter / preset / column state lives in the scope store.
  const scopeProjects = useScopeStore(function (s) { return s.scopeProjects; });
  const scopeTags = useScopeStore(function (s) { return s.scopeTags; });
  const scopeStates = useScopeStore(function (s) { return s.scopeStates; });
  const filterMyCurrentStage = useScopeStore(function (s) { return s.filterMyCurrentStage; });
  const filterMyFutureStage = useScopeStore(function (s) { return s.filterMyFutureStage; });
  const filterMyPriorStage = useScopeStore(function (s) { return s.filterMyPriorStage; });
  const appHiddenCols = useScopeStore(function (s) { return s.hiddenCols; });
  const appShownStageCols = useScopeStore(function (s) { return s.shownStageCols; });
  const scopePresets = useScopeStore(function (s) { return s.scopePresets; });
  const defaultPresetName = useScopeStore(function (s) { return s.defaultPresetName; });
  const activePresetName = useScopeStore(function (s) { return s.activePresetName; });
  const presetSaveOpen = useScopeStore(function (s) { return s.presetSaveOpen; });
  const presetNameInput = useScopeStore(function (s) { return s.presetNameInput; });
  const setScopeProjects = useScopeStore(function (s) { return s.setScopeProjects; });
  const setScopeTags = useScopeStore(function (s) { return s.setScopeTags; });
  const setScopeStates = useScopeStore(function (s) { return s.setScopeStates; });
  const setPresetSaveOpen = useScopeStore(function (s) { return s.setPresetSaveOpen; });
  const setPresetNameInput = useScopeStore(function (s) { return s.setPresetNameInput; });
  const applyPreset = useScopeStore(function (s) { return s.applyPreset; });
  const clearView = useScopeStore(function (s) { return s.clearView; });
  const savePreset = useScopeStore(function (s) { return s.savePreset; });
  const reconcileActivePreset = useScopeStore(function (s) { return s.reconcileActivePreset; });

  // Save preset (store write + toast).
  function handleSavePreset(name: string): void {
    const saved = savePreset(name);
    if (saved) message.success('Preset "' + saved + '" saved');
  }

  // Clear the active-preset marker once the user edits filters away from it.
  useEffect(function () {
    reconcileActivePreset();
  }, [scopeProjects, scopeTags, filterMyCurrentStage, filterMyFutureStage, filterMyPriorStage, scopeStates, appHiddenCols, appShownStageCols, reconcileActivePreset]);
  // Reflow all Highcharts instances on window resize
  useEffect(function () {
    let timer: ReturnType<typeof setTimeout> | undefined;
    function handleResize() {
      clearTimeout(timer);
      timer = setTimeout(function () {
        if (typeof Highcharts !== 'undefined' && Highcharts.charts) {
          Highcharts.charts.forEach(function (chart) {
            if (chart) chart.reflow();
          });
        }
      }, 200);
    }
    window.addEventListener('resize', handleResize);
    return function () { window.removeEventListener('resize', handleResize); clearTimeout(timer); };
  }, []);

  // Current user name for the "Assigned to Me" scope filters.
  const scopeCurrentUser = currentUser?.userName ?? null;

  // Derive project options from all bundles
  const scopeProjectOptions = useMemo<SelectOption[]>(function () {
    const seen: Record<string, boolean> = {};
    return bundles.reduce<SelectOption[]>(function (acc, b) {
      if (b.projectName && !seen[b.projectName]) {
        seen[b.projectName] = true;
        acc.push({ label: b.projectName, value: b.projectName });
      }
      return acc;
    }, []);
  }, [bundles]);

  // Build a stable string key for a Domino tag that incorporates its
  // taxonomy namespace. Tags belonging to a namespace become
  // "Namespace::Name" so filtering against "Therapeutic_Modality::Biologic"
  // doesn't collide with an ungrouped tag also named "Biologic".
  function tagFilterKey(t: DominoTag): string {
    const ns = t && t.namespaceLabel;
    const name = (t && t.name) || (t && (t.key + ': ' + t.value)) || '';
    return ns ? (ns + '::' + name) : name;
  }

  // Derive tag options from projectTagsMap (live data). Returns AntD
  // grouped options when tags have a namespaceLabel, falling back to a
  // flat "(uncategorized)" group for tags with no namespace.
  const scopeTagOptions = useMemo(function () {
    const byNamespace: Record<string, Record<string, SelectOption>> = {};            // namespaceLabel -> {tagKey: {label, value}}
    const UNCATEGORIZED = '(uncategorized)';
    bundles.forEach(function (b) {
      const pTags = projectTagsMap[b.projectId || ''] || [];
      pTags.forEach(function (t) {
        const ns = (t && t.namespaceLabel) || UNCATEGORIZED;
        const name = (t && t.name) || (t && (t.key + ': ' + t.value)) || '';
        if (!name) return;
        if (!byNamespace[ns]) byNamespace[ns] = {};
        const key = tagFilterKey(t);
        if (!byNamespace[ns][key]) {
          byNamespace[ns][key] = {
            label: name,                  // display the leaf name; group provides context
            value: key,                   // namespaced filter key
            title: (t && t.description) || undefined,
          };
        }
      });
    });
    const namespaces = Object.keys(byNamespace).sort(function (a, b) {
      if (a === UNCATEGORIZED) return 1;
      if (b === UNCATEGORIZED) return -1;
      return a.localeCompare(b);
    });
    return namespaces.map(function (ns) {
      const opts = Object.keys(byNamespace[ns]).sort().map(function (k) { return byNamespace[ns][k]; });
      return { label: ns.replace(/_/g, ' '), title: ns, options: opts };
    });
  }, [bundles, projectTagsMap]);

  // Derive user options for "My Work" persona selector from live project members

  // Apply universal scope to get scopedBundles
  const scopedBundles = useMemo<Bundle[]>(function () {
    return bundles.filter(function (b) {
      // Project filter
      if (scopeProjects.length > 0 && (b.projectName === undefined || scopeProjects.indexOf(b.projectName) < 0)) return false;
      // Tag filter. scopeTags carries the namespaced "Namespace::Name"
      // keys produced by tagFilterKey, so match against the same shape.
      if (scopeTags.length > 0) {
        const pTags = projectTagsMap[b.projectId || ''] || [];
        const tagKeys = pTags.map(tagFilterKey);
        const matchesTag = scopeTags.some(function (ft) { return tagKeys.indexOf(ft) >= 0; });
        if (!matchesTag) return false;
      }
      // State filter
      if (scopeStates.length > 0 && (b.state === undefined || scopeStates.indexOf(b.state) < 0)) return false;
      // "Assigned to Me" checkbox filters -if any checked, bundle must match at least one
      const anyCheckbox = filterMyCurrentStage || filterMyFutureStage || filterMyPriorStage;
      if (anyCheckbox && scopeCurrentUser) {
        const stageNames = (b.stages || []).map(function (s) { return s.stage ? s.stage.name : ''; });
        const curIdx = stageNames.indexOf(b.stage);
        let matchesAny = false;
        if (filterMyCurrentStage) {
          (b.stages || []).forEach(function (s) {
            if (s.stage && s.stage.name === b.stage && s.assignee && s.assignee.name === scopeCurrentUser) matchesAny = true;
          });
        }
        if (filterMyFutureStage && !matchesAny) {
          (b.stages || []).forEach(function (s, idx) {
            if (idx > curIdx && s.assignee && s.assignee.name === scopeCurrentUser) matchesAny = true;
          });
        }
        if (filterMyPriorStage && !matchesAny) {
          (b.stages || []).forEach(function (s, idx) {
            if (idx < curIdx && s.assignee && s.assignee.name === scopeCurrentUser) matchesAny = true;
          });
        }
        if (!matchesAny) return false;
      }
      return true;
    });
  }, [bundles, scopeProjects, scopeTags, scopeStates, filterMyCurrentStage, filterMyFutureStage, filterMyPriorStage, scopeCurrentUser, projectTagsMap]);

  const hasColumnCustomization = JSON.stringify(appHiddenCols) !== JSON.stringify(['policy']) || appShownStageCols.length > 0;
  const hasScopeFilters = scopeProjects.length > 0 || scopeTags.length > 0 || scopeStates.length > 0 || filterMyCurrentStage || filterMyFutureStage || filterMyPriorStage || hasColumnCustomization;

  // Whitelabel terminology (React Query; only once connected to live Domino).
  const { data: terminology } = useTerminology(connected);
  const terms = useMemo<Terms>(function () {
    return terminology
      ? { bundle: capWords(terminology.bundle || ''), policy: capWords(terminology.policy || '') }
      : DEFAULT_TERMS;
  }, [terminology]);

  // Data Explorer URL discovery (React Query).
  const { data: dataExplorer } = useDataExplorerUrl();
  const dataExplorerUrl = dataExplorer?.url ?? null;

  const [drawerInitialView, setDrawerInitialView] = useState<string | null>(null);
  const [drawerInitialStage, setDrawerInitialStage] = useState<string | null>(null);

  function handleSelectBundle(bundle: Bundle, initialView?: any): void {
    setSelectedBundle(bundle);
    // initialView can be a plain string ('evidence', 'attachments', etc)
    // or an object {view, stage} when the caller wants to deep-link
    // into a specific stage section of the Evidence tab.
    if (initialView && typeof initialView === 'object') {
      setDrawerInitialView(initialView.view || null);
      setDrawerInitialStage(initialView.stage || null);
    } else {
      setDrawerInitialView(initialView || null);
      setDrawerInitialStage(null);
    }
    setDrawerOpen(true);
  }

  const scopeFilterBarNode = (
    <div className="global-filter-bar">
      <Select mode="multiple" placeholder="Filter by project" value={scopeProjects} onChange={setScopeProjects} allowClear maxTagCount={0} maxTagPlaceholder={function (_omitted) { return scopeProjects.length + ' selected'; }} style={{ minWidth: 200 }} options={scopeProjectOptions} />
      <Select mode="multiple" placeholder="Filter by tags" value={scopeTags} onChange={setScopeTags} allowClear maxTagCount={0} maxTagPlaceholder={function (_omitted) { return scopeTags.length + ' selected'; }} style={{ minWidth: 180 }} options={scopeTagOptions} />
      <Select mode="multiple" placeholder="Filter by state" value={scopeStates} onChange={setScopeStates} allowClear maxTagCount={0} maxTagPlaceholder={function (_omitted) { return scopeStates.length + ' selected'; }} style={{ minWidth: 170 }}
        options={[{ label: 'Active', value: 'Active' }, { label: 'Complete', value: 'Complete' }, { label: 'Archived', value: 'Archived' }]}
      />
      {/* Active filter chips row — only rendered when filters are set */}
      {hasScopeFilters ? (
        <div style={{ flexBasis: '100%', position: 'relative', paddingTop: 8, marginTop: 4 }}>
          <div style={{ position: 'absolute', top: 0, left: -16, right: -40, height: 1, background: '#E0E0E0' }} />
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {scopeProjects.map(function (v) {
              return (
                <Tag key={'p:' + v} closable onClose={function () { setScopeProjects(scopeProjects.filter(function (x) { return x !== v; })); }} style={{ borderRadius: 100, fontSize: 12, margin: 0, background: '#fff', borderColor: '#D6D6D6', color: '#2E2E38' }}>
                  <span style={{ color: '#8F8FA3', marginRight: 4 }}>Project:</span>{v}
                </Tag>
              );
            })}
            {scopeTags.map(function (v) {
              return (
                <Tag key={'t:' + v} closable onClose={function () { setScopeTags(scopeTags.filter(function (x) { return x !== v; })); }} style={{ borderRadius: 100, fontSize: 12, margin: 0, background: '#fff', borderColor: '#D6D6D6', color: '#2E2E38' }}>
                  <span style={{ color: '#8F8FA3', marginRight: 4 }}>Tag:</span>{v}
                </Tag>
              );
            })}
            {scopeStates.map(function (v) {
              return (
                <Tag key={'s:' + v} closable onClose={function () { setScopeStates(scopeStates.filter(function (x) { return x !== v; })); }} style={{ borderRadius: 100, fontSize: 12, margin: 0, background: '#fff', borderColor: '#D6D6D6', color: '#2E2E38' }}>
                  <span style={{ color: '#8F8FA3', marginRight: 4 }}>State:</span>{v}
                </Tag>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );

  // Shown when the dashboard's base load fails outright (no data to render).
  // A 503 / network failure means the backend can't reach Domino; other
  // statuses are surfaced with the server's (prefixed) error message.
  function renderConnectionError() {
    const notConnected = errorStatus == null || errorStatus === 502 || errorStatus === 503 || errorStatus === 504;
    return (
      <div className="page-container">
        <Result
          status={notConnected ? 'warning' : 'error'}
          title={notConnected ? 'Not connected to Domino' : "Couldn't load data"}
          subTitle={notConnected
            ? 'The app can’t reach the Domino APIs. Outside a Domino App, DOMINO_USER_HOST and a forwarded auth token are not set; inside Domino, the governance service may be temporarily unavailable.'
            : (error ? error.message : 'Something went wrong while loading.')}
          extra={<Button type="primary" onClick={function () { refresh(); }}>Retry</Button>}
        />
      </div>
    );
  }

  function renderPage() {
    // Assignment Rules always gets unfiltered bundles (it has its own project selector)
    // All other pages get scopedBundles
    return (
      <QCTrackerPage
        bundles={scopedBundles}
        loading={loading}
        enriching={enriching}
        onSelectBundle={handleSelectBundle}
        selectedBundle={selectedBundle}
        terms={terms}
        projectMembersCache={projectMembersCache}
        dataExplorerUrl={dataExplorerUrl}
        connected={connected}
        policies={livePolicies}
        projects={liveProjects}
        debugMode={debugMode}
        currentUser={currentUser}
        onRefresh={function () { if (connected) refresh(); }}
        filterBar={scopeFilterBarNode}
        savedViewsNode={
          <Select
            placeholder="Select a view..."
            value={activePresetName || undefined}
            onChange={function (val) {
              if (!val) { clearView(); return; }
              const preset = scopePresets.find(function (p) { return p.name === val; });
              if (preset) applyPreset(preset);
            }}
            allowClear
            style={{ minWidth: 180 }}
            options={scopePresets.map(function (p) { return { label: (defaultPresetName === p.name ? '★ ' : '') + p.name, value: p.name }; })}
          />
        }
        saveViewBtn={(activePresetName || hasScopeFilters) ? (
          <Tooltip title="Save view">
            <Button
              onClick={function () { setPresetSaveOpen(true); setPresetNameInput(activePresetName || ''); }}
              icon={<PlusIcon />}
            />
          </Tooltip>
        ) : null}
      />
    );
  }


  return (
    <ConfigProvider theme={dominoTheme}>
      <div>
        <div className="app-layout app-layout-no-topnav">
          <div className="main-content-wrapper">
            {/* Save preset modal */}
            <Modal
              title="Save view"
              open={presetSaveOpen}
              onCancel={function () { setPresetSaveOpen(false); setPresetNameInput(''); }}
              footer={[
                <Button key="cancel" type="link" onClick={function () { setPresetSaveOpen(false); setPresetNameInput(''); }}>Cancel</Button>,
                <Button key="ok" type="primary" disabled={!presetNameInput.trim()} onClick={function () { handleSavePreset(presetNameInput); }}>
                  {scopePresets.some(function (p) { return p.name === presetNameInput.trim(); }) ? 'Overwrite' : 'Save view'}
                </Button>,
              ]}
              width={520}
            >
              <div style={{ padding: '24px 32px' }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#2E2E38', marginBottom: 6 }}>View name</div>
                <Input
                  placeholder='e.g. "My Active Work" or "Project X Overview"'
                  value={presetNameInput}
                  onChange={function (e) { setPresetNameInput(e.target.value); }}
                  onPressEnter={function () { if (presetNameInput.trim()) handleSavePreset(presetNameInput); }}
                  autoFocus
                />
                {scopePresets.some(function (p) { return p.name === presetNameInput.trim(); })
                  ? <div style={{ marginTop: 6, fontSize: 12, color: '#CCB718' }}>A view with this name already exists and will be overwritten.</div>
                  : null}
                {scopePresets.length > 0
                  ? (
                    <div style={{ marginTop: 16 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#2E2E38', marginBottom: 6 }}>Or select an existing view to update</div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {scopePresets.map(function (p) {
                          const isSelected = presetNameInput.trim() === p.name;
                          return (
                            <Tag
                              key={p.name}
                              color={isSelected ? 'purple' : 'default'}
                              style={{ cursor: 'pointer', userSelect: 'none', fontSize: 12 }}
                              onClick={function () { setPresetNameInput(p.name); }}
                            >{(defaultPresetName === p.name ? '★ ' : '') + p.name}</Tag>
                          );
                        })}
                      </div>
                    </div>
                  )
                  : null}
              </div>
            </Modal>
            <div className="main-content">
              {loading && bundles.length === 0
                ? (
                  <div className="page-container">
                    <Skeleton active title={{ width: '30%' }} paragraph={{ rows: 0 }} style={{ marginBottom: 16 }} />
                    <div className="stats-row" style={{ marginBottom: 24 }}>
                      <div className="stat-card"><Skeleton active title={{ width: '60%' }} paragraph={{ rows: 1, width: ['40%'] }} /></div>
                      <div className="stat-card"><Skeleton active title={{ width: '60%' }} paragraph={{ rows: 1, width: ['40%'] }} /></div>
                      <div className="stat-card"><Skeleton active title={{ width: '60%' }} paragraph={{ rows: 1, width: ['40%'] }} /></div>
                      <div className="stat-card"><Skeleton active title={{ width: '60%' }} paragraph={{ rows: 1, width: ['40%'] }} /></div>
                    </div>
                    <div className="panel" style={{ padding: 16 }}>
                      <Skeleton active title={false} paragraph={{ rows: 8, width: ['100%', '95%', '100%', '90%', '100%', '95%', '85%', '100%'] }} />
                    </div>
                  </div>
                )
                : error
                  ? renderConnectionError()
                  : renderPage()
              }
            </div>{/* end main-content */}
          </div>{/* end main-content-wrapper */}
        </div>
        <DetailDrawer
          bundle={selectedBundle}
          visible={drawerOpen}
          onClose={function () { setDrawerOpen(false); setDrawerInitialView(null); setDrawerInitialStage(null); }}
          terms={terms}
          dataExplorerUrl={dataExplorerUrl}
          projectMembersCache={projectMembersCache}
          initialView={drawerInitialView}
          initialStage={drawerInitialStage}
          debugMode={debugMode}
        />
      </div>
    </ConfigProvider>
  );
}

export default App;
