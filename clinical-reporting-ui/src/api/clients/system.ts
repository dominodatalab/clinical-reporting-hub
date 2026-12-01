import { api } from '../client';
import type { Terminology, DataExplorerUrl } from '../types/system';

/** Fetches the terminology used in the system.
 *
 * @returns A promise that resolves to the terminology used in the system.
 */
export function getTerminology(): Promise<Terminology> {
  return api.get<Terminology>('api/v1/terminology');
}

/** Fetches the URL for the data explorer.
 *
 * @returns A promise that resolves to the URL for the data explorer.
 */
export function getDataExplorerUrl(): Promise<DataExplorerUrl> {
  return api.get<DataExplorerUrl>('api/v1/data-explorer-url');
}
