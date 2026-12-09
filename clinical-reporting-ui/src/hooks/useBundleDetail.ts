import { useQuery } from '@tanstack/react-query';
import { getBundleDetail } from '../api/clients/governance';
import type { BundleDetail } from '../api/types/governance';

/**
 * Lazy-load the consolidated bundle/policy/evidence payload. Cached per bundle
 * and never auto-refetched (staleTime Infinity); callers force a reload with
 * the returned query's refetch() after a save/transition/run/reassign.
 *
 * @param bundleId The bundle ID to load.
 * @param enabled Whether to enable the query (e.g., only if bundleId is non-null).
 * @returns A React Query result object with the bundle detail data.
 */
export function useBundleDetail(bundleId: string | null | undefined, enabled: boolean) {
  return useQuery<BundleDetail>({
    queryKey: ['bundleDetail', bundleId],
    queryFn: function () {
      return getBundleDetail(bundleId as string);
    },
    enabled: !!bundleId && enabled,
    staleTime: Infinity,
    structuralSharing: false,
  });
}
