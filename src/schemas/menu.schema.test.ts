import { describe, expect, test } from 'vitest';
import { menuSchema } from './menu';
import type { MenuFormValues } from './menu';

const PARENT_ID = '5eed0000-0000-4000-8000-000000000002';
const KEY_RULE = 'Use lowercase letters, digits and -, starting with a letter.';

const VALID: MenuFormValues = {
  key: 'reports',
  label: 'Reports',
  path: '/reports',
  type: 'NAV',
  parentId: '',
  icon: '',
  sortOrder: 110,
  isActive: true,
};

function check(changes: Partial<MenuFormValues>) {
  return menuSchema.safeParse({ ...VALID, ...changes });
}

// The first message for this field, or undefined when the field passes
function messageFor(changes: Partial<MenuFormValues>, field: keyof MenuFormValues) {
  const result = check(changes);
  if (result.success) {
    return undefined;
  }
  for (const issue of result.error.issues) {
    if (issue.path[0] === field) {
      return issue.message;
    }
  }
  return undefined;
}

describe('edge values', () => {
  describe('key', () => {
    test('lowercase letters, digits and - pass; 100 characters pass, 101 fail', () => {
      for (const key of ['reports', 'patient-detail', 'a1-b', 'r'.repeat(100)]) {
        expect(check({ key: key }).success).toBe(true);
      }
      expect(messageFor({ key: 'r'.repeat(101) }, 'key')).toBe('At most 100 characters.');
    });

    test('anything else fails, checked as sent (no trimming)', () => {
      for (const key of ['Reports_1', '1abc', '-abc', 'abc_d', 'ab c', ' abc', 'abc ']) {
        expect(messageFor({ key: key }, 'key')).toBe(KEY_RULE);
      }
    });

    test('empty is required', () => {
      expect(messageFor({ key: '' }, 'key')).toBe('Key is required.');
    });
  });

  describe('label and path', () => {
    test('label: 255 characters pass, 256 fail; blank fails', () => {
      expect(check({ label: 'l'.repeat(255) }).success).toBe(true);
      expect(messageFor({ label: 'l'.repeat(256) }, 'label')).toBe('At most 255 characters.');
      expect(messageFor({ label: '' }, 'label')).toBe('Label is required.');
      expect(messageFor({ label: '   ' }, 'label')).toBe('Label is required.');
    });

    test("label of a non-breaking space passes: the server's trim keeps it", () => {
      expect(check({ label: ' ' }).success).toBe(true);
    });

    test('path: 512 characters pass, 513 fail; blank fails', () => {
      expect(check({ path: `/${'p'.repeat(511)}` }).success).toBe(true);
      expect(messageFor({ path: `/${'p'.repeat(512)}` }, 'path')).toBe('At most 512 characters.');
      expect(messageFor({ path: ' ' }, 'path')).toBe('Path is required.');
    });
  });

  describe('icon', () => {
    test('empty passes; 100 characters pass, 101 fail', () => {
      expect(check({ icon: '' }).success).toBe(true);
      expect(check({ icon: 'i'.repeat(100) }).success).toBe(true);
      expect(messageFor({ icon: 'i'.repeat(101) }, 'icon')).toBe('At most 100 characters.');
    });
  });

  describe('parent', () => {
    test('a DETAIL needs one', () => {
      expect(check({ type: 'DETAIL', parentId: PARENT_ID }).success).toBe(true);
      expect(messageFor({ type: 'DETAIL', parentId: '' }, 'parentId')).toBe(
        'Pick the NAV menu this DETAIL sits under.',
      );
    });

    test('a NAV passes with none, and with one left from before (it is not sent)', () => {
      expect(check({ type: 'NAV', parentId: '' }).success).toBe(true);
      expect(check({ type: 'NAV', parentId: PARENT_ID }).success).toBe(true);
    });
  });

  describe('order', () => {
    test('whole numbers within Java Integer pass, negative and 0 too', () => {
      for (const sortOrder of [0, -5, 110, -2147483648, 2147483647]) {
        expect(check({ sortOrder: sortOrder }).success).toBe(true);
      }
    });

    test('empty box (NaN), a decimal or infinity: not a whole number', () => {
      for (const sortOrder of [NaN, 1.5, Infinity]) {
        expect(messageFor({ sortOrder: sortOrder }, 'sortOrder')).toBe('Enter a whole number.');
      }
    });

    test('beyond Java Integer fails with the limit', () => {
      expect(messageFor({ sortOrder: 2147483648 }, 'sortOrder')).toBe(
        'Order must be at most 2147483647.',
      );
      expect(messageFor({ sortOrder: -2147483649 }, 'sortOrder')).toBe(
        'Order must be at least -2147483648.',
      );
    });
  });
});
