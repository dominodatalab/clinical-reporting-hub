import type { Bundle } from '../types/domino';

/**
 * Builds a deep link to a Domino job given the full bundle and job ID.
 * @param fullBundle The full bundle object, which should contain the project owner and project name.
 * @param jobId The ID of the job to link to.
 * @returns A string representing the deep link to the job, or null if the jobId is not provided or if the project owner or name is missing from the bundle.
 */
export function buildJobHref(fullBundle: Bundle | null | undefined, jobId?: string): string | null {
    if (!jobId) return null;
    const owner = (fullBundle || {}).projectOwner;
    const proj = (fullBundle || {}).projectName;
    if (!owner || !proj) return null;
    let host = '';
    try {
        host = window.location.origin;
    } catch {
        /* ignore */
    }
    return host + '/u/' + encodeURIComponent(owner) + '/' + encodeURIComponent(proj) + '/jobs/' + jobId;
}