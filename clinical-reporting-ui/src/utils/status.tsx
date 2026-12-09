import { Tag } from 'antd';
import type { ReactElement } from 'react';

/**
 * Returns a color string based on the provided state.
 * - "active" returns "purple"
 * - "complete" returns "success"
 * - "archived" returns "default"
 * - any other value or undefined returns "default"
 *
 * @param state The state string to evaluate.
 * @returns A string representing the color associated with the state.
 */
export function stateColor(state?: string): string {
  if (!state) return 'default';
  const s = state.toLowerCase();
  if (s === 'active') return 'purple';
  if (s === 'complete') return 'success';
  if (s === 'archived') return 'default';
  return 'default';
}

/**
 * Returns a color code based on the provided approval status.
 * - "approved" returns "#28A464"
 * - "conditionally approved" returns "#0070CC"
 * - "pending submission" returns "#CCB718"
 * - "pending review" returns "#FF6543"
 * - any other value or undefined returns "#E0E0E0"
 *
 * @param status The approval status string to evaluate.
 * @returns A string representing the color code associated with the approval status.
 */
export function approvalStatusColor(status?: string): string {
  if (!status) return '#E0E0E0';
  const s = status.toLowerCase().replace(/\s+/g, '');
  if (s === 'approved') return '#28A464';
  if (s === 'conditionallyapproved') return '#0070CC';
  if (s === 'pendingsubmission') return '#CCB718';
  if (s === 'pendingreview') return '#FF6543';
  return '#E0E0E0';
}

/**
 * Returns a color code based on the provided severity level.
 * - "S0" returns "#C20A29"
 * - "S1" returns "#FF6543"
 * - "S2" returns "#CCB718"
 * - "S3" returns "#0070CC"
 * - any other value or undefined returns "#8F8FA3"
 *
 * @param sev The severity level string to evaluate.
 * @returns A string representing the color code associated with the severity level.
 */
export function severityColor(sev?: string): string {
  const map: Record<string, string> = { S0: '#C20A29', S1: '#FF6543', S2: '#CCB718', S3: '#0070CC' };
  return (sev && map[sev]) || '#8F8FA3';
}

/**
 * Returns a label string based on the provided approval status.
 * - "approved" returns "Approved"
 * - "conditionally approved" returns "Conditionally Approved"
 * - "pending submission" returns "Pending Submission"
 * - "pending review" returns "Pending Review"
 * - any other value or undefined returns "Unknown"
 *
 * @param status The approval status string to evaluate.
 * @returns A string representing the label associated with the approval status.
 */
export function approvalStatusLabel(status?: string): string {
  if (!status) return 'Unknown';
  return status.replace(/([A-Z])/g, ' $1').trim();
}

/**
 * Returns a ReactElement representing a Tag component with a color and label based on the provided finding status.
 * - "ToDo" returns a default colored tag with the label "To Do"
 * - "InProgress" returns a processing colored tag with the label "In Progress"
 * - "InReview" returns a warning colored tag with the label "In Review"
 * - "Done" returns a success colored tag with the label "Done"
 * - "WontDo" returns a default colored tag with the label "Won't Do"
 * - any other value or undefined returns a default colored tag with the label "Unknown"
 *
 * @param status The finding status string to evaluate.
 * @returns A ReactElement representing the Tag component with the appropriate color and label.
 */
export function findingStatusTag(status?: string): ReactElement {
  const colorMap: Record<string, string> = {
    ToDo: 'default',
    InProgress: 'processing',
    InReview: 'warning',
    Done: 'success',
    WontDo: 'default',
  };
  return (
    <Tag color={(status && colorMap[status]) || 'default'}>
      {(status || '').replace(/([A-Z])/g, ' $1').trim()}
    </Tag>
  );
}
