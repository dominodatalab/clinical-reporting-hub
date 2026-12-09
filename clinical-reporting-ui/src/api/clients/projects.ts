import { api } from '../client';
import type { GitInfo, Project, ProjectCollaborator } from '../types/projects';

/** Lists all projects.
 *
 * @returns A promise that resolves to a list of projects.
 */
export function listProjects(): Promise<Project[]> {
  return api.get<Project[]>('api/v1/projects');
}

/** Lists the collaborators for a specific project by its id.
 *
 * @param projectId The id of the project for which to fetch collaborators.
 * @returns A promise that resolves to the collaborators of the specified project.
 */
export function getProjectCollaborators(projectId: string): Promise<ProjectCollaborator[]> {
  return api.get<ProjectCollaborator[]>(`api/v1/projects/${projectId}/collaborators`);
}

/** Fetches the Git information for a specific project by its id.
 *
 * @param projectId The id of the project for which to fetch Git information.
 * @returns A promise that resolves to the Git information of the specified project.
 */
export function getProjectGitInfo(projectId: string): Promise<GitInfo> {
  return api.get<GitInfo>(`api/v1/projects/${projectId}/git-info`);
}
