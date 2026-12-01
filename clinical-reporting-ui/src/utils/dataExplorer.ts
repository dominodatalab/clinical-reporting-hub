import type { Attachment } from '../types/domino';

/** List of file extensions that are supported by the Data Explorer. */
export const DATA_EXPLORER_EXTENSIONS = ['.csv', '.parquet', '.xpt', '.sas7bdat'];

/**
 * Checks if a given filename has an extension that is supported by the Data Explorer.
 *
 * @param filename The name of the file to check.
 * @returns True if the filename has a supported extension, false otherwise.
 */
export function isDataExplorerFile(filename?: string): boolean {
  if (!filename) return false;
  const lower = filename.toLowerCase();
  return DATA_EXPLORER_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

/**
 * Constructs the path to a file in the Data Explorer based on the provided attachment.
 *
 * @param attachment The attachment object containing file information.
 * @returns The constructed path as a string, or null if the path cannot be constructed.
 */
export function buildDataExplorerPath(attachment: Attachment): string | null {
  const id = attachment.identifier || {};
  const filename = id.filename || '';
  if (!filename) return null;

  if (attachment.type === 'DatasetSnapshotFile') {
    // Path: /domino/datasets/local/snapshots/{datasetName}/{snapshotVersion}/{filename}
    const dsName = id.datasetName;
    const snapVer = id.snapshotVersion;
    if (dsName && snapVer != null) {
      return '/domino/datasets/local/snapshots/' + dsName + '/' + snapVer + '/' + filename;
    }
    // Fallback: live dataset path
    if (dsName) return '/domino/datasets/local/' + dsName + '/' + filename;
  }

  if (attachment.type === 'NetAppVolumeSnapshotFile') {
    // Path: /domino/netapp-volumes/{volumeName}/{filename}
    const volName = id.volumeName;
    if (volName) return '/domino/netapp-volumes/' + volName + '/' + filename;
  }

  return null;
}

/**
 * Builds a full URL to the Data Explorer for a given attachment, using the provided base URL.
 *
 * @param baseUrl The base URL of the Data Explorer.
 * @param attachment The attachment object containing file information.
 * @returns The full URL to the Data Explorer for the attachment, or null if the URL cannot be constructed.
 */
export function buildDataExplorerUrl(baseUrl: string | null, attachment: Attachment): string | null {
  if (!baseUrl) return null;
  const path = buildDataExplorerPath(attachment);
  if (!path) return null;
  return baseUrl.replace(/\/$/, '') + '/?dataset=' + encodeURIComponent(path);
}

/**
 * Opens the Data Explorer in a new browser tab for the given URL and path.
 *
 * @param url The URL to open in the Data Explorer.
 * @param _path The path to the specific dataset or file (not used in this function).
 * @param e Optional event object to prevent default behavior (e.g., for link clicks).
 */
export function openDataExplorer(url: string, _path: string | null, e?: { preventDefault(): void }): void {
  if (e) e.preventDefault();
  window.open(url, '_blank', 'noopener,noreferrer');
}
