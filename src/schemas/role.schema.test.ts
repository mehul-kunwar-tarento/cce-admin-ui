import { describe, expect, test } from 'vitest';
import { createRoleSchema, updateRoleSchema } from './role';

function createRole(name: string, displayName = 'Nurse') {
  return createRoleSchema.safeParse({ name: name, displayName: displayName, description: '' });
}

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0].message;
}

describe('create role: name', () => {
  test('capitals, digits and _ pass', () => {
    expect(createRole('NURSE').success).toBe(true);
    expect(createRole('NURSE_2').success).toBe(true);
  });

  test('100 characters pass, 101 fail', () => {
    expect(createRole('N'.repeat(100)).success).toBe(true);

    const result = createRole('N'.repeat(101));
    expect(result.success).toBe(false);
    expect(firstMessage(result)).toBe('At most 100 characters.');
  });

  test('must start with a capital letter and hold only capitals, digits and _', () => {
    for (const name of ['1NURSE', '_NURSE', 'NURSE-1', 'Nurse', 'NURSE 1']) {
      const result = createRole(name);
      expect(result.success).toBe(false);
      expect(firstMessage(result)).toBe('Use capital letters, digits and _, starting with a letter.');
    }
  });

  test('empty is required', () => {
    expect(firstMessage(createRole(''))).toBe('Name is required.');
  });
});

describe('create role: display name and description', () => {
  test('255 characters pass, 256 fail', () => {
    expect(createRole('NURSE', 'd'.repeat(255)).success).toBe(true);
    expect(firstMessage(createRole('NURSE', 'd'.repeat(256)))).toBe('At most 255 characters.');
  });

  test('blank display name fails', () => {
    expect(firstMessage(createRole('NURSE', ''))).toBe('Display name is required.');
    expect(firstMessage(createRole('NURSE', '   '))).toBe('Display name is required.');
  });

  test('empty description passes', () => {
    expect(createRole('NURSE').success).toBe(true);
  });
});

describe('edit role', () => {
  test('display name: not blank, at most 255', () => {
    expect(updateRoleSchema.safeParse({ displayName: 'd'.repeat(255), description: '' }).success).toBe(true);
    expect(updateRoleSchema.safeParse({ displayName: 'd'.repeat(256), description: '' }).success).toBe(false);
    expect(updateRoleSchema.safeParse({ displayName: ' ', description: '' }).success).toBe(false);
  });
});
