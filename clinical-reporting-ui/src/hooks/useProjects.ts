import { useQuery } from '@tanstack/react-query';
import { getProjectGitInfo } from '../api/clients/projects';
import type { GitInfo } from '../api/types/projects';

/**
 * Fetches Git information for a given project using React Query.
 *
 * @param projectId The id of the project for which to fetch Git information.
 * @returns An object containing the Git information for the project, or null if the projectId is not provided.
 */
export function useProjectGitInfo(projectId?: string) {
  return useQuery<GitInfo>({
    queryKey: ['gitInfo', projectId],
    queryFn: () => getProjectGitInfo(projectId as string),
    enabled: !!projectId,
    staleTime: Infinity, // repo metadata is stable within a session
  });
}
