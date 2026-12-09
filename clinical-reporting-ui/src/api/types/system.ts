/**
 * The terminology information for the system.
 *
 * @property {string} [bundle] The terminology bundle.
 * @property {string} [policy] The terminology policy.
 */
export interface Terminology {
  bundle?: string;
  policy?: string;
}

/**
 * The URL information for the Data Explorer app.
 *
 * @property {string} [url] The URL of the Data Explorer app.
 */
export interface DataExplorerUrl {
  url?: string;
}
