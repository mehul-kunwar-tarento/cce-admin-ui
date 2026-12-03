import { describe, expect, test } from 'vitest';
import type { PermissionInput } from '../../api/types';
import type { PermissionFormRow } from '../../schemas/permission';
import { cleanRow, duplicateOf, sameRows } from './permissionRows';

function formRow(uriPattern: string, description = '', httpMethod: 'GET' | 'POST' = 'GET') {
  const row: PermissionFormRow = {
    httpMethod: httpMethod,
    uriPattern: uriPattern,
    description: description,
    resourceCategory: '',
  };
  return row;
}

function input(uriPattern: string, description: string | null = null): PermissionInput {
  return {
    httpMethod: 'GET',
    uriPattern: uriPattern,
    description: description,
    resourceCategory: null,
  };
}

describe('cleanRow', () => {
  test('trims every box and turns a blank note into none', () => {
    const cleaned = cleanRow({
      httpMethod: 'POST',
      uriPattern: '  /admin/v1/users  ',
      description: '  Create users ',
      resourceCategory: '   ',
    });
    expect(cleaned).toEqual({
      httpMethod: 'POST',
      uriPattern: '/admin/v1/users',
      description: 'Create users',
      resourceCategory: null,
    });
  });
});

describe('sameRows', () => {
  test('order does not count', () => {
    expect(sameRows([input('/a'), input('/b')], [input('/b'), input('/a')])).toBe(true);
  });

  test('a later row with the same method and pattern counts once, the first one wins', () => {
    const loaded = [input('/a', 'first')];
    expect(sameRows([input('/a', 'first'), input('/a', 'second')], loaded)).toBe(true);
    expect(sameRows([input('/a', 'second'), input('/a', 'first')], loaded)).toBe(false);
  });

  test('a changed description alone is a change', () => {
    expect(sameRows([input('/a', 'new')], [input('/a', 'old')])).toBe(false);
  });

  test('a row more or less is a change', () => {
    expect(sameRows([input('/a'), input('/b')], [input('/a')])).toBe(false);
    expect(sameRows([], [input('/a')])).toBe(false);
  });
});

describe('duplicateOf', () => {
  test('marks a later row with the same method and pattern with the first row number', () => {
    const rows = [formRow('/me/**'), formRow('/users'), formRow(' /me/** ', 'again')];
    expect(duplicateOf(rows)).toEqual([null, null, 1]);
  });

  test('another method is not a duplicate', () => {
    expect(duplicateOf([formRow('/users'), formRow('/users', '', 'POST')])).toEqual([null, null]);
  });

  test('empty patterns are left alone', () => {
    expect(duplicateOf([formRow(''), formRow('')])).toEqual([null, null]);
  });
});
