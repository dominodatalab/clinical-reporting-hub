/**
 * Capitalizes the first letter of a string.
 *
 * @param string The string to capitalize.
 * @returns The input string with the first letter capitalized. If the input string is empty or null, it returns the input string as is.
 */
export function capFirst(string: string): string {
  return string ? string.charAt(0).toUpperCase() + string.slice(1) : string;
}

/**
 * Capitalizes the first letter of each word in a string.
 *
 * @param string The string to capitalize.
 * @returns The input string with the first letter of each word capitalized. If the input string is empty or null, it returns the input string as is.
 */
export function capWords(string: string): string {
  return string ? string.replace(/\b[a-z]/g, (c) => c.toUpperCase()) : string;
}

/**
 * Parses a raw server error string, attempting to extract a meaningful error message from it.
 * The function first tries to parse the raw string as JSON.
 * If successful, it looks for a `detail` or `message` property in the parsed object.
 * If the `detail` is a string, it attempts to parse it again as JSON to extract an inner message.
 * If any parsing fails, it falls back to returning the original raw string.
 *
 * @param raw The raw error string returned from the server.
 * @returns A string representing the extracted error message, or the original raw string if parsing fails.
 */
export function parseServerError(raw: string): string {
  try {
    const outer = JSON.parse(raw);
    const detail = typeof outer === 'string' ? outer : outer.detail || outer.message || raw;
    if (typeof detail === 'string') {
      try {
        const inner = JSON.parse(detail);
        return inner.Message || inner.message || inner.error || detail;
      } catch {
        return detail;
      }
    }
    return String(detail);
  } catch {
    return raw;
  }
}
