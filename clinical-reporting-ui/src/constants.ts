import type { Terms } from './types/domino';
import { font } from './theme';

/**
 * Default terminology used in the system. This is a fallback in case the API does not provide terminology.
 */
export const DEFAULT_TERMS: Terms = { bundle: 'Bundle', policy: 'Policy' };

/**
 * A stack of monospaced fonts to use in the application, led by the Domino
 * Design System code font (Roboto Mono). The first available font is used.
 */
export const MONO_STACK = font.mono;
