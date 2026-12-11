/**
 * The response from the API for a list of snapshots. The `data` field is an array of snapshot entries,
 * and the `error` field is a string describing any error that occurred.
 *
 * @property {Snapshot[]} [data] An array of snapshot entries.
 * @property {string} [error] A string describing any error that occurred.
 */
export interface SnapshotsResponse {
  data?: Snapshot[];
  error?: string;
}

/**
 * A dataset or NetApp volume.
 *
 * @property {string} [id] The id of the snapshot.
 * @property {string} [createdAt] The creation timestamp of the snapshot.
 */
export interface Snapshot {
  id?: string;
  createdAt?: string;
}