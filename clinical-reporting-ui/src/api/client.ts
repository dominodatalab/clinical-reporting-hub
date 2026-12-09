import { parseServerError } from '../utils/format';

/**
 * An error thrown for a non-2xx API response. Carries the HTTP status so callers
 * can distinguish, for example, a 503 (backend not connected to Domino) from a
 * generic failure, and the raw response body for debugging.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly body: string;

  constructor(status: number, message: string, body: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

/**
 * A simple wrapper around the fetch API to handle JSON requests and responses.
 *
 * @param method The HTTP method (GET, POST, PATCH, etc.)
 * @param path The endpoint path
 * @param body Optional request body for methods like POST and PATCH
 * @returns A promise that resolves to the parsed JSON response
 * @throws {ApiError} When the response status is not ok (carries the status code).
 */
async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = { method };
  if (body !== undefined) {
    init.headers = { 'Content-Type': 'application/json' };
    init.body = JSON.stringify(body);
  }
  const resp = await fetch(path, init);
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    throw new ApiError(resp.status, parseServerError(text) || resp.statusText, text);
  }
  if (resp.status === 204) {
    return undefined as unknown as T;
  }
  return (await resp.json()) as T;
}

/**
 * A simple API client that provides methods for making GET, POST, and PATCH requests.
 */
export const api = {
  get: <T = unknown>(path: string): Promise<T> => request<T>('GET', path),
  post: <T = unknown>(path: string, body?: unknown): Promise<T> => request<T>('POST', path, body),
  patch: <T = unknown>(path: string, body?: unknown): Promise<T> => request<T>('PATCH', path, body),
};
