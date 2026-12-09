import { useQuery } from '@tanstack/react-query';
import { getTerminology, getDataExplorerUrl } from '../api/clients/system';
import type { Terminology, DataExplorerUrl } from '../api/types/system';

/**
 * Fetches the terminology used in the system using React Query.
 *
 * @param enabled Whether to enable the query (e.g., only if the user is logged in).
 * @returns A React Query result object with the terminology data.
 */
export function useTerminology(enabled: boolean) {
  return useQuery<Terminology>({
    queryKey: ['terminology'],
    queryFn: getTerminology,
    enabled,
    staleTime: Infinity,
  });
}

/**
 * Fetches the URL for the data explorer using React Query.
 *
 * @returns A React Query result object with the data explorer URL.
 */
export function useDataExplorerUrl() {
  return useQuery<DataExplorerUrl>({
    queryKey: ['dataExplorerUrl'],
    queryFn: getDataExplorerUrl,
    staleTime: Infinity,
  });
}
