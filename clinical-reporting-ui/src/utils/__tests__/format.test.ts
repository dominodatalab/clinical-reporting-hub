import { describe, it, expect } from 'vitest';
import { capFirst, capWords, parseServerError } from '../format';

describe('capFirst', () => {
  it('capitalizes the first letter', () => {
    expect(capFirst('hello')).toBe('Hello');
  });

  it('leaves an empty string untouched', () => {
    expect(capFirst('')).toBe('');
  });
});

describe('capWords', () => {
  it('capitalizes the first letter of each word', () => {
    expect(capWords('double programming stage')).toBe('Double Programming Stage');
  });

  it('leaves already-capitalized words untouched', () => {
    expect(capWords('Self QC')).toBe('Self QC');
  });
});

describe('parseServerError', () => {
  it('returns a plain, non-JSON string unchanged', () => {
    expect(parseServerError('Something broke')).toBe('Something broke');
  });

  it('extracts the detail field from a JSON envelope', () => {
    expect(parseServerError(JSON.stringify({ detail: 'Not found' }))).toBe('Not found');
  });

  it('extracts an inner Message from a nested JSON detail', () => {
    const raw = JSON.stringify({ detail: JSON.stringify({ Message: 'Upstream failed' }) });
    expect(parseServerError(raw)).toBe('Upstream failed');
  });

  it('prefers message when detail is absent', () => {
    expect(parseServerError(JSON.stringify({ message: 'Bad request' }))).toBe('Bad request');
  });

  it('falls back to the raw string when detail is a non-JSON string', () => {
    expect(parseServerError(JSON.stringify({ detail: 'just text' }))).toBe('just text');
  });
});
