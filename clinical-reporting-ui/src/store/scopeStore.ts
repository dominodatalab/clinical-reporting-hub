import { create } from 'zustand';
import type { ScopePreset } from '../types/domino';

/** An updater for the list of columns, which can be either a new array of column keys or a function that takes the previous array and returns a new one. */
type ColsUpdater = string[] | ((prev: string[]) => string[]);

/**
 * Universal scope filters, column visibility, and saved presets. Lifted out of
 * App so the filter bar, saved-views control, and the tracker's column picker
 * all read/write one source of truth instead of threading props.
 *
 * @property scopeProjects The list of project ids to filter by.
 * @property scopeTags The list of tag ids to filter by.
 * @property scopeStates The list of state ids to filter by.
 * @property filterMyCurrentStage Whether to filter for items in the user's current stage.
 * @property filterMyFutureStage Whether to filter for items in the user's future stages.
 * @property filterMyPriorStage Whether to filter for items in the user's prior stages.
 * @property hiddenCols The list of column keys that are hidden.
 * @property shownStageCols The list of stage column keys that are shown.
 * @property scopePresets The list of saved scope presets.
 * @property defaultPresetName The name of the default preset, if any.
 * @property activePresetName The name of the currently active preset, if any.
 * @property presetSaveOpen Whether the save preset dialog is open.
 * @property presetNameInput The current value of the preset name input field.
 */
export interface ScopeState {
  scopeProjects: string[];
  scopeTags: string[];
  scopeStates: string[];
  filterMyCurrentStage: boolean;
  filterMyFutureStage: boolean;
  filterMyPriorStage: boolean;

  hiddenCols: string[];
  shownStageCols: string[];

  scopePresets: ScopePreset[];
  defaultPresetName: string | null;
  activePresetName: string | null;
  presetSaveOpen: boolean;
  presetNameInput: string;

  setScopeProjects: (v: string[]) => void;
  setScopeTags: (v: string[]) => void;
  setScopeStates: (v: string[]) => void;
  setFilterMyCurrentStage: (v: boolean) => void;
  setFilterMyFutureStage: (v: boolean) => void;
  setFilterMyPriorStage: (v: boolean) => void;
  setHiddenCols: (u: ColsUpdater) => void;
  setShownStageCols: (u: ColsUpdater) => void;

  setActivePresetName: (v: string | null) => void;
  setPresetSaveOpen: (v: boolean) => void;
  setPresetNameInput: (v: string) => void;

  /** Apply a saved preset to the live scope/column state. */
  applyPreset: (preset: ScopePreset) => void;
  /** Add or overwrite a preset from the current scope state; returns its name. */
  savePreset: (name: string) => string | null;
  /** Reset all filters/columns and clear the active preset ("no view"). */
  clearView: () => void;
  /** Clear the active preset marker once the live filters diverge from it. */
  reconcileActivePreset: () => void;
}

/** The default set of columns that are hidden when no preset is applied. */
const DEFAULT_HIDDEN_COLS = ['policy'];

/**
 * Read the saved presets from localStorage, or return an empty array if none exist.
 *
 * @returns An array of saved scope presets.
 */
function readPresets(): ScopePreset[] {
  try {
    const saved = localStorage.getItem('sce_scope_presets');
    return saved ? (JSON.parse(saved) as ScopePreset[]) : [];
  } catch (e) { return []; }
}

/**
 * Persist the given presets to localStorage. If an error occurs, it is silently ignored.
 *
 * @param presets The array of scope presets to persist.
 */
function persistPresets(presets: ScopePreset[]): void {
  try { localStorage.setItem('sce_scope_presets', JSON.stringify(presets)); } catch (e) {}
}

/**
 * Read the name of the default preset from localStorage, or return null if none exists.
 *
 * @returns The name of the default preset, or null if none exists.
 */
function readDefaultName(): string | null {
  try { return localStorage.getItem('sce_scope_default_preset') || null; } catch (e) { return null; }
}

/**
 * Apply an updater function or array to the previous value, returning the new value.
 *
 * @param prev The previous value.
 * @param u The updater function or array.
 * @returns The new value.
 */
function applyUpdater(prev: string[], u: ColsUpdater): string[] {
  return typeof u === 'function' ? u(prev) : u;
}

/** The initial state is derived from the saved presets and default preset name. If a matching preset is found, its values are used; otherwise, defaults are applied. */
const presets = readPresets();
/** The default preset name is read from localStorage. If it matches a saved preset, that preset's values are used to initialize the store; otherwise, defaults are applied. */
const defaultName = readDefaultName();
/** The initial preset is the one that matches the default name, or null if none match. */
const initial = presets.find(function (p) { return p.name === defaultName; }) || null;

/**
 * The scope store is a Zustand store that holds the universal scope filters, column visibility, and saved presets. It provides methods to update the state and apply presets.
 */
export const useScopeStore = create<ScopeState>(function (set, get) {
  return {
    scopeProjects: initial ? (initial.projects || []) : [],
    scopeTags: initial ? (initial.tags || []) : [],
    scopeStates: initial ? (initial.states || []) : [],
    filterMyCurrentStage: initial ? !!initial.myCurrentStage : false,
    filterMyFutureStage: initial ? !!initial.myFutureStage : false,
    filterMyPriorStage: initial ? !!initial.myPriorStage : false,

    hiddenCols: initial ? (initial.hiddenCols || DEFAULT_HIDDEN_COLS) : DEFAULT_HIDDEN_COLS,
    shownStageCols: initial ? (initial.shownStageCols || []) : [],

    scopePresets: presets,
    defaultPresetName: defaultName,
    activePresetName: defaultName,
    presetSaveOpen: false,
    presetNameInput: '',

    setScopeProjects: function (v) { set({ scopeProjects: v }); },
    setScopeTags: function (v) { set({ scopeTags: v }); },
    setScopeStates: function (v) { set({ scopeStates: v }); },
    setFilterMyCurrentStage: function (v) { set({ filterMyCurrentStage: v }); },
    setFilterMyFutureStage: function (v) { set({ filterMyFutureStage: v }); },
    setFilterMyPriorStage: function (v) { set({ filterMyPriorStage: v }); },
    setHiddenCols: function (u) { set({ hiddenCols: applyUpdater(get().hiddenCols, u) }); },
    setShownStageCols: function (u) { set({ shownStageCols: applyUpdater(get().shownStageCols, u) }); },

    setActivePresetName: function (v) { set({ activePresetName: v }); },
    setPresetSaveOpen: function (v) { set({ presetSaveOpen: v }); },
    setPresetNameInput: function (v) { set({ presetNameInput: v }); },

    applyPreset: function (preset) {
      set({
        scopeProjects: preset.projects || [],
        scopeTags: preset.tags || [],
        scopeStates: preset.states || [],
        filterMyCurrentStage: !!preset.myCurrentStage,
        filterMyFutureStage: !!preset.myFutureStage,
        filterMyPriorStage: !!preset.myPriorStage,
        hiddenCols: preset.hiddenCols || DEFAULT_HIDDEN_COLS,
        shownStageCols: preset.shownStageCols || [],
        activePresetName: preset.name,
      });
    },

    savePreset: function (name) {
      const trimmed = (name || '').trim();
      if (!trimmed) return null;
      const s = get();
      const preset: ScopePreset = {
        name: trimmed,
        projects: s.scopeProjects,
        tags: s.scopeTags,
        myCurrentStage: s.filterMyCurrentStage,
        myFutureStage: s.filterMyFutureStage,
        myPriorStage: s.filterMyPriorStage,
        states: s.scopeStates,
        hiddenCols: s.hiddenCols,
        shownStageCols: s.shownStageCols,
      };
      const updated = s.scopePresets.filter(function (p) { return p.name !== preset.name; });
      updated.push(preset);
      persistPresets(updated);
      set({ scopePresets: updated, activePresetName: preset.name, presetSaveOpen: false, presetNameInput: '' });
      return preset.name;
    },

    clearView: function () {
      set({
        scopeProjects: [],
        scopeTags: [],
        scopeStates: [],
        filterMyCurrentStage: false,
        filterMyFutureStage: false,
        filterMyPriorStage: false,
        hiddenCols: DEFAULT_HIDDEN_COLS,
        shownStageCols: [],
        activePresetName: null,
      });
    },

    reconcileActivePreset: function () {
      const s = get();
      if (!s.activePresetName) return;
      const active = s.scopePresets.find(function (p) { return p.name === s.activePresetName; });
      if (!active) return;
      const same = JSON.stringify(active.projects || []) === JSON.stringify(s.scopeProjects)
        && JSON.stringify(active.tags || []) === JSON.stringify(s.scopeTags)
        && !!active.myCurrentStage === s.filterMyCurrentStage
        && !!active.myFutureStage === s.filterMyFutureStage
        && !!active.myPriorStage === s.filterMyPriorStage
        && JSON.stringify(active.states || []) === JSON.stringify(s.scopeStates)
        && JSON.stringify(active.hiddenCols || DEFAULT_HIDDEN_COLS) === JSON.stringify(s.hiddenCols)
        && JSON.stringify(active.shownStageCols || []) === JSON.stringify(s.shownStageCols);
      if (!same) set({ activePresetName: null });
    },
  };
});
