import { api } from '../client';
import type { LogsResponse } from '../types/jobs';

/** Fetches the logs for a specific job by its id.
 *
 * @param jobId The id of the job for which to fetch logs.
 * @returns A promise that resolves to the logs of the specified job.
 */
export function getJobLogs(jobId: string): Promise<LogsResponse> {
  return api.get<LogsResponse>(`api/v1/jobs/${jobId}/logs`);
}
