import type { Attachment, Bundle, RemoteSnapshots, RemoteSnapshotEntry } from '../types/domino';

/**
 * An entry in the version index for tracking the maximum version and related information.
 */
interface VersionIndexEntry {
  maxVersion: number;
  maxSnapshotTime?: number | string;
  latestBundleId?: string;
  sourceName: string;
}

/**
 * The staleness index that holds the maximum versions for datasets and volumes.
 */
interface StalenessIndex {
  datasetMaxVersions: Record<string, VersionIndexEntry>;
  volumeMaxVersions: Record<string, VersionIndexEntry>;
}

/**
 * Compute the staleness of attachments based on their snapshot versions and the maximum versions found in the dataset and volume attachments.
 *
 * @param allAttachments Array of attachments to compute staleness for.
 * @returns A StalenessIndex containing the maximum versions for datasets and volumes.
 */
export function computeSnapshotStaleness(allAttachments: Attachment[]): StalenessIndex {
  const datasetMaxVersions: Record<string, VersionIndexEntry> = {};
  const volumeMaxVersions: Record<string, VersionIndexEntry> = {};

  allAttachments.forEach((a) => {
    const id = a.identifier || {};
    const ver = id.snapshotVersion;
    if (ver == null) return;

    if (a.type === 'DatasetSnapshotFile') {
      const dsKey = id.datasetId || id.datasetName;
      if (!dsKey) return;
      const cur = datasetMaxVersions[dsKey];
      if (!cur || ver > cur.maxVersion) {
        datasetMaxVersions[dsKey] = {
          maxVersion: ver,
          maxSnapshotTime: id.snapshotCreationTime,
          latestBundleId: a.bundle ? a.bundle.id : a._bundleId,
          sourceName: id.datasetName || dsKey,
        };
      }
    }

    if (a.type === 'NetAppVolumeSnapshotFile') {
      const volKey = id.volumeId || id.volumeName;
      if (!volKey) return;
      const cur = volumeMaxVersions[volKey];
      if (!cur || ver > cur.maxVersion) {
        volumeMaxVersions[volKey] = {
          maxVersion: ver,
          maxSnapshotTime: id.snapshotCreationTime,
          latestBundleId: a.bundle ? a.bundle.id : a._bundleId,
          sourceName: id.volumeName || volKey,
        };
      }
    }
  });

  allAttachments.forEach((a) => {
    const id = a.identifier || {};
    const ver = id.snapshotVersion;
    if (ver == null) {
      a._staleness = null;
      return;
    }

    let index: VersionIndexEntry | null = null;
    if (a.type === 'DatasetSnapshotFile') {
      const dsKey = id.datasetId || id.datasetName;
      index = dsKey ? datasetMaxVersions[dsKey] : null;
    } else if (a.type === 'NetAppVolumeSnapshotFile') {
      const volKey = id.volumeId || id.volumeName;
      index = volKey ? volumeMaxVersions[volKey] : null;
    }

    if (!index) {
      a._staleness = null;
      return;
    }

    if (ver < index.maxVersion) {
      a._staleness = {
        isStale: true,
        currentVersion: ver,
        latestVersion: index.maxVersion,
        latestSnapshotTime: index.maxSnapshotTime,
        versionsBehind: index.maxVersion - ver,
        sourceName: index.sourceName,
      };
    } else {
      a._staleness = {
        isStale: false,
        currentVersion: ver,
        latestVersion: index.maxVersion,
        sourceName: index.sourceName,
      };
    }
  });

  return { datasetMaxVersions, volumeMaxVersions };
}

/**
 * Merge remote staleness information into the local attachments.
 *
 * @param allAttachments Array of attachments to update with remote staleness information.
 * @param remote Optional remote snapshots data to compare against.
 */
export function mergeRemoteStaleness(allAttachments: Attachment[], remote?: RemoteSnapshots): void {
  if (!remote) return;
  allAttachments.forEach((a) => {
    const staleness = a._staleness;
    if (!staleness) return;
    const id = a.identifier || {};
    const attachedTime = toTimestamp(id.snapshotCreationTime);
    if (attachedTime == null) return;

    let entry: RemoteSnapshotEntry | null = null;
    if (a.type === 'DatasetSnapshotFile') {
      const dsKey = id.datasetId || id.datasetName;
      entry = dsKey && remote.datasets ? remote.datasets[dsKey] : null;
    } else if (a.type === 'NetAppVolumeSnapshotFile') {
      const volKey = id.volumeId || id.volumeName;
      entry = volKey && remote.volumes ? remote.volumes[volKey] : null;
    }

    if (entry && entry.latestTime > attachedTime) {
      staleness.isStale = true;
      staleness.latestSnapshotTime = entry.latestSnapshotTime;
      staleness.remoteChecked = true;
    }
  });
}

/**
 * Count the number of stale attachments in a given bundle.
 *
 * @param bundle The bundle to check for stale attachments.
 * @returns The count of stale attachments.
 */
export function countStaleAttachments(bundle: Bundle): number {
  const attachments = bundle._attachments || [];
  let count = 0;
  for (let i = 0; i < attachments.length; i++) {
    if (attachments[i]._staleness && attachments[i]._staleness!.isStale) count++;
  }
  return count;
}

/**
 * Convert a value to milliseconds since the epoch.
 *
 * @param v The value to convert, which can be a number, string, or undefined.
 * @returns The number of milliseconds since the epoch, or null if the input is invalid.
 */
function toTimestamp(v: number | string | undefined): number | null {
  if (v == null) return null;
  const ms = typeof v === 'number' ? v : Date.parse(v);
  return isNaN(ms) ? null : ms;
}


