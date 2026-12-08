import { describe, expect, test } from 'vitest';
import { trimLikeServer } from './serverText';

describe('trimLikeServer', () => {
  test('removes spaces, tabs and line breaks at both ends only', () => {
    expect(trimLikeServer(' \t KE-002 \n')).toBe('KE-002');
    expect(trimLikeServer('KE 002')).toBe('KE 002');
  });

  test('keeps a non-breaking space, as the server does', () => {
    expect(trimLikeServer(' KE-002 ')).toBe(' KE-002 ');
  });

  test('all blank becomes empty', () => {
    expect(trimLikeServer('   ')).toBe('');
    expect(trimLikeServer('')).toBe('');
  });
});
