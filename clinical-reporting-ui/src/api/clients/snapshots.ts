import { api } from '../client';
import type { SnapshotsResponse } from '../types/snapshots';

/** Lists all snapshots for a given dataset.
 *
 * @param datasetId
 * @returns A promise that resolves to a list of snapshots.
 */
export function getDatasetSnapshots(datasetId: string): Promise<SnapshotsResponse> {
  return api.get<SnapshotsResponse>(`api/v1/datasets/${datasetId}/snapshots?limit=100`);
}

/** Lists all snapshots for a given NetApp volume.
 *
 * @param volumeId
 * @returns A promise that resolves to a list of snapshots.
 */
export function getVolumeSnapshots(volumeId: string): Promise<SnapshotsResponse> {
  return api.get<SnapshotsResponse>(`api/v1/volumes/${volumeId}/snapshots?limit=100`);
}
