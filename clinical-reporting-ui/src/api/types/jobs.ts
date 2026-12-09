/**
 * Response structure for job logs.
 *
 * @property jobId The id of the job.
 * @property status The status of the job (e.g., "running", "completed", "failed").
 * @property text The log text associated with the job.
 * @property lineCount The number of lines in the log text.
 * @property error Any error message related to fetching the logs.
 */
export interface LogsResponse {
  jobId?: string;
  status?: string;
  text?: string;
  lineCount?: number;
  error?: string;
}
