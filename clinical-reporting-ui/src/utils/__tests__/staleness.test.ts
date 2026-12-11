import { describe, it, expect } from 'vitest';
import type { Attachment, Bundle } from '../../types/domino';
import {
  computeSnapshotStaleness,
  mergeRemoteStaleness,
  countStaleAttachments,
} from '../staleness';

function datasetAttachment(id: string, datasetId: string, version: number, createdTime?: number): Attachment {
  return {
    id,
    type: 'DatasetSnapshotFile',
    identifier: { datasetId, datasetName: 'ADSL', snapshotVersion: version, snapshotCreationTime: createdTime },
  } as Attachment;
}

describe('computeSnapshotStaleness', () => {
  it('marks the older version of a dataset as stale', () => {
    const older = datasetAttachment('a1', 'ds1', 1);
    const newer = datasetAttachment('a2', 'ds1', 3);
    computeSnapshotStaleness([older, newer]);

    expect(older._staleness).toMatchObject({ isStale: true, currentVersion: 1, latestVersion: 3, versionsBehind: 2 });
    expect(newer._staleness).toMatchObject({ isStale: false, currentVersion: 3, latestVersion: 3 });
  });

  it('records a null staleness for attachments without a version', () => {
    const noVersion = { id: 'a3', type: 'DatasetSnapshotFile', identifier: { datasetId: 'ds1' } } as Attachment;
    computeSnapshotStaleness([noVersion]);
    expect(noVersion._staleness).toBeNull();
  });

  it('tracks volumes independently from datasets', () => {
    const v1 = {
      id: 'v1',
      type: 'NetAppVolumeSnapshotFile',
      identifier: { volumeId: 'vol1', volumeName: 'Raw', snapshotVersion: 2 },
    } as Attachment;
    const v2 = {
      id: 'v2',
      type: 'NetAppVolumeSnapshotFile',
      identifier: { volumeId: 'vol1', volumeName: 'Raw', snapshotVersion: 5 },
    } as Attachment;
    computeSnapshotStaleness([v1, v2]);
    expect(v1._staleness?.isStale).toBe(true);
    expect(v2._staleness?.isStale).toBe(false);
  });
});

describe('mergeRemoteStaleness', () => {
  it('flags an attachment as stale when the remote snapshot is newer', () => {
    const att = datasetAttachment('a1', 'ds1', 1, 1000);
    computeSnapshotStaleness([att]);
    att._staleness = { isStale: false, currentVersion: 1, latestVersion: 1 };

    mergeRemoteStaleness([att], { datasets: { ds1: { latestTime: 2000, latestSnapshotTime: 2000 } } });

    expect(att._staleness).toMatchObject({ isStale: true, remoteChecked: true });
  });

  it('is a no-op without remote data', () => {
    const att = datasetAttachment('a1', 'ds1', 1, 1000);
    att._staleness = { isStale: false, currentVersion: 1, latestVersion: 1 };
    mergeRemoteStaleness([att], undefined);
    expect(att._staleness.isStale).toBe(false);
  });
});

describe('countStaleAttachments', () => {
  it('counts attachments flagged stale on the bundle', () => {
    const bundle = {
      id: 'b1',
      _attachments: [
        { id: 'a1', _staleness: { isStale: true, currentVersion: 1, latestVersion: 2 } },
        { id: 'a2', _staleness: { isStale: false, currentVersion: 2, latestVersion: 2 } },
        { id: 'a3', _staleness: null },
      ],
    } as unknown as Bundle;
    expect(countStaleAttachments(bundle)).toBe(1);
  });

  it('returns 0 when there are no attachments', () => {
    expect(countStaleAttachments({ id: 'b1' } as Bundle)).toBe(0);
  });
});
