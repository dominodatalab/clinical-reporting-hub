import type { Bundle } from '../types/domino';

/**
 * Options for constructing a URL to a specific bundle in Domino.
 *
 * @property {string} [stageName] The name of the stage to include in the URL.
 * @property {string} [findingId] The ID of the finding to include in the URL.
 * @property {boolean} [findingsPage] Whether to navigate to the findings page.
 */
export interface DominoUrlOpts {
  stageName?: string;
  findingId?: string;
  findingsPage?: boolean;
}

/**
 * Constructs a URL to a specific bundle in Domino.
 *
 * @param bundle The bundle object containing information about the bundle.
 * @param optsOrStageName Optional parameters for constructing the URL. Can be a string representing the stage name or an object with additional options.
 * @returns A string representing the constructed URL to the bundle, or null if the bundle is invalid.
 */
export function getDominoBundleUrl(bundle: Bundle | null, optsOrStageName?: string | DominoUrlOpts): string | null {
  if (!bundle || !bundle.id) return null;
  let opts: DominoUrlOpts = {};
  if (typeof optsOrStageName === 'string') {
    opts.stageName = optsOrStageName;
  } else if (optsOrStageName) {
    opts = optsOrStageName;
  }
  let host = '';
  try {
    host = window.location.origin;
  } catch {
    /* ignore */
  }

  const owner = bundle.projectOwner || '';
  const project = bundle.projectName || '';
  if (!owner || !project) {
    return host + '/governance/bundles/' + bundle.id;
  }

  let url =
    host +
    '/u/' +
    encodeURIComponent(owner) +
    '/' +
    encodeURIComponent(project) +
    '/governance/bundle/' +
    bundle.id;

  if (bundle.policyId) {
    url += '/policy/' + bundle.policyId;
    const versionId = bundle.policyVersionId || bundle._policyVersionId;
    if (versionId) {
      url += '/version/' + versionId;
      if (opts.stageName) {
        const stageSlug = opts.stageName
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '');
        url += '/evidence/stage/' + stageSlug;
      }
    }
  }

  if (opts.findingsPage) {
    url += '/findings';
  } else if (opts.findingId) {
    url += '/finding/' + opts.findingId;
  }

  return url;
}

/**
 * Retrieves the names of all stages associated with a given bundle.
 *
 * @param bundle The bundle object containing information about the stages.
 * @returns An array of strings representing the names of the stages. If the bundle has no stages, an empty array is returned.
 */
export function getBundleStageNames(bundle: Bundle): string[] {
  if (!bundle.stages || bundle.stages.length === 0) return [];
  return bundle.stages.map((s) => (s.stage ? s.stage.name || '' : '')).filter(Boolean);
}

/**
 * Derives the index of the current stage of a bundle based on its stage name.
 *
 * @param bundle The bundle object containing information about the current stage and all stages.
 * @returns The index of the current stage in the list of stage names. If the current stage is not found, it returns 0.
 */
export function deriveBundleStageIndex(bundle: Bundle): number {
  const stageNames = getBundleStageNames(bundle);
  if (stageNames.length === 0) return 0;
  const currentStageName = bundle.stage || '';
  for (let i = 0; i < stageNames.length; i++) {
    if (stageNames[i] === currentStageName) return i;
  }
  for (let j = 0; j < stageNames.length; j++) {
    if (
      currentStageName.toLowerCase().indexOf(stageNames[j].toLowerCase().split(' ')[0].toLowerCase()) >= 0 ||
      stageNames[j].toLowerCase().indexOf(currentStageName.toLowerCase().split(' ')[0].toLowerCase()) >= 0
    ) {
      return j;
    }
  }
  return 0;
}

/**
 * Calculates the progress of a bundle as a percentage based on its current stage and total stages.
 *
 * @param bundle The bundle object containing information about the current stage and all stages.
 * @returns A number representing the progress of the bundle as a percentage (0 to 100). If the bundle has no stages, it returns 0 or 100 based on the bundle's state.
 */
export function getBundleProgress(bundle: Bundle): number {
  const stageNames = getBundleStageNames(bundle);
  if (stageNames.length <= 1) return bundle.state === 'Complete' ? 100 : 0;
  const idx = deriveBundleStageIndex(bundle);
  if (bundle.state === 'Complete') return 100;
  return Math.round((idx / (stageNames.length - 1)) * 100);
}
