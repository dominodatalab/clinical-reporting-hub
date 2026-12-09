import type { EvidenceArtifact } from '../types/domino';

/**
 * Heuristic: an artifact was populated by an agent if its help text contains "populated", "auto-populated", "generated", or "agent-".
 * @param art The artifact to check.
 * @returns True if the artifact was populated by an agent, false otherwise.
 */
export function isAgentPopulated(art?: EvidenceArtifact | null): boolean {
  const help = (art?.details || {}).helpText || '';
  return /^\s*(populated|auto-populated|generated|agent-)/i.test(help);
}

/**
 * Heuristic: a value was written by an agent user. This is determined by checking if the `submittedBy` string contains the word "agent" (case-insensitive).
 * @param submittedBy The string to check, typically the username of the submitter.
 * @returns True if the string contains "agent", false otherwise.
 */
export function isAgentAuthored(submittedBy?: string | null): boolean {
  if (!submittedBy) return false;
  return /\bagent/i.test(String(submittedBy));
}
