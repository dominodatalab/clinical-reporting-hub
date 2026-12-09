import { describe, it, expect, beforeEach } from 'vitest';
import { useScopeStore } from '../scopeStore';

const BASELINE = {
  scopeProjects: [],
  scopeTags: [],
  scopeStates: [],
  filterMyCurrentStage: false,
  filterMyFutureStage: false,
  filterMyPriorStage: false,
  hiddenCols: ['policy'],
  shownStageCols: [],
  scopePresets: [],
  defaultPresetName: null,
  activePresetName: null,
  presetSaveOpen: false,
  presetNameInput: '',
};

beforeEach(() => {
  localStorage.clear();
  useScopeStore.setState(BASELINE);
});

describe('savePreset', () => {
  it('returns null and saves nothing for a blank name', () => {
    expect(useScopeStore.getState().savePreset('   ')).toBeNull();
    expect(useScopeStore.getState().scopePresets).toHaveLength(0);
  });

  it('captures the current scope, persists it, and marks it active', () => {
    useScopeStore.setState({ scopeProjects: ['p1'], scopeStates: ['Active'] });
    const name = useScopeStore.getState().savePreset('My View');

    expect(name).toBe('My View');
    const state = useScopeStore.getState();
    expect(state.activePresetName).toBe('My View');
    expect(state.scopePresets).toHaveLength(1);
    expect(state.scopePresets[0]).toMatchObject({ name: 'My View', projects: ['p1'], states: ['Active'] });

    const persisted = JSON.parse(localStorage.getItem('sce_scope_presets') || '[]');
    expect(persisted[0].name).toBe('My View');
  });

  it('overwrites a preset of the same name rather than duplicating it', () => {
    useScopeStore.setState({ scopeProjects: ['p1'] });
    useScopeStore.getState().savePreset('View');
    useScopeStore.setState({ scopeProjects: ['p2'] });
    useScopeStore.getState().savePreset('View');

    const presets = useScopeStore.getState().scopePresets;
    expect(presets).toHaveLength(1);
    expect(presets[0].projects).toEqual(['p2']);
  });
});

describe('applyPreset', () => {
  it('loads the preset values into the live scope and sets it active', () => {
    useScopeStore.getState().applyPreset({
      name: 'Active Only',
      projects: ['p1'],
      states: ['Active'],
      myCurrentStage: true,
    });

    const state = useScopeStore.getState();
    expect(state.scopeProjects).toEqual(['p1']);
    expect(state.scopeStates).toEqual(['Active']);
    expect(state.filterMyCurrentStage).toBe(true);
    expect(state.activePresetName).toBe('Active Only');
  });

  it('falls back to default hidden columns when the preset omits them', () => {
    useScopeStore.getState().applyPreset({ name: 'X' });
    expect(useScopeStore.getState().hiddenCols).toEqual(['policy']);
  });
});

describe('clearView', () => {
  it('resets filters and columns and clears the active preset', () => {
    useScopeStore.setState({
      scopeProjects: ['p1'],
      scopeStates: ['Active'],
      filterMyCurrentStage: true,
      hiddenCols: [],
      activePresetName: 'View',
    });

    useScopeStore.getState().clearView();

    const state = useScopeStore.getState();
    expect(state.scopeProjects).toEqual([]);
    expect(state.scopeStates).toEqual([]);
    expect(state.filterMyCurrentStage).toBe(false);
    expect(state.hiddenCols).toEqual(['policy']);
    expect(state.activePresetName).toBeNull();
  });
});

describe('reconcileActivePreset', () => {
  it('clears the active preset once the live filters diverge from it', () => {
    useScopeStore.getState().savePreset('View');
    expect(useScopeStore.getState().activePresetName).toBe('View');

    useScopeStore.setState({ scopeProjects: ['changed'] });
    useScopeStore.getState().reconcileActivePreset();

    expect(useScopeStore.getState().activePresetName).toBeNull();
  });

  it('keeps the active preset while the live filters still match', () => {
    useScopeStore.getState().savePreset('View');
    useScopeStore.getState().reconcileActivePreset();
    expect(useScopeStore.getState().activePresetName).toBe('View');
  });
});
