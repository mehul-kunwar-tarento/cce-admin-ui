import { describe, expect, test } from 'vitest';
import { createUserSchema, updateProfileSchema } from './user';
import type { CreateUserValues } from './user';

const GOOD: CreateUserValues = {
  username: 'u4_check',
  email: 'u4_check@cce.local',
  firstName: 'U4',
  lastName: 'Check',
  facilityScope: '',
  roleIds: ['3f1a6c2e-8b4d-4e9f-a1c7-5d2e8f0b6a91'],
};

// The message for one field, or undefined when the field passes
function messageFor(changes: Partial<CreateUserValues>, field: keyof CreateUserValues) {
  const result = createUserSchema.safeParse({ ...GOOD, ...changes });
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

function letters(count: number): string {
  return 'a'.repeat(count);
}

// An address of exactly the given length
function emailOfLength(length: number): string {
  const domain = '@cce.local';
  return letters(length - domain.length) + domain;
}

describe('createUserSchema', () => {
  test('a good user passes', () => {
    expect(createUserSchema.safeParse(GOOD).success).toBe(true);
  });

  test('missing first name, bad email, 2-character username and no role: four messages', () => {
    const result = createUserSchema.safeParse({
      ...GOOD,
      username: 'ab',
      email: 'not-an-email',
      firstName: '',
      roleIds: [],
    });

    expect(result.success).toBe(false);
    const messages: Record<string, string> = {};
    for (const issue of result.error?.issues ?? []) {
      messages[String(issue.path[0])] = issue.message;
    }
    expect(messages).toEqual({
      username: "Use 3–255 characters (spaces at the ends don't count).",
      email: 'Enter a valid email address.',
      firstName: 'First name is required.',
      roleIds: 'Pick at least one role.',
    });
  });

  test('username: 3 to 255 characters, counted after trimming', () => {
    expect(messageFor({ username: 'ab' }, 'username')).toBeDefined();
    expect(messageFor({ username: 'abc' }, 'username')).toBeUndefined();
    expect(messageFor({ username: '  ab  ' }, 'username')).toBeDefined();
    expect(messageFor({ username: 'ABC' }, 'username')).toBeUndefined();
    expect(messageFor({ username: letters(255) }, 'username')).toBeUndefined();
    expect(messageFor({ username: letters(256) }, 'username')).toBeDefined();
    expect(messageFor({ username: '   ' }, 'username')).toBe('Username is required.');
  });

  test('email: only text before and after the last @, as loose as the server', () => {
    expect(messageFor({ email: 'a@b' }, 'email')).toBeUndefined();
    expect(messageFor({ email: 'é@x.org' }, 'email')).toBeUndefined();
    expect(messageFor({ email: '"a b"@c.org' }, 'email')).toBeUndefined();
    expect(messageFor({ email: '  A@B.org  ' }, 'email')).toBeUndefined();
    expect(messageFor({ email: 'ab' }, 'email')).toBe('Enter a valid email address.');
    expect(messageFor({ email: '@b' }, 'email')).toBe('Enter a valid email address.');
    expect(messageFor({ email: 'a@' }, 'email')).toBe('Enter a valid email address.');
    expect(messageFor({ email: '' }, 'email')).toBe('Email is required.');
  });

  test('email: at most 255 characters, counted after trimming', () => {
    expect(messageFor({ email: emailOfLength(255) }, 'email')).toBeUndefined();
    expect(messageFor({ email: `  ${emailOfLength(255)}  ` }, 'email')).toBeUndefined();
    expect(messageFor({ email: emailOfLength(256) }, 'email')).toBe('At most 255 characters.');
  });

  test('names: not blank and at most 255, as typed', () => {
    expect(messageFor({ lastName: '   ' }, 'lastName')).toBe('Last name is required.');
    // The server's trim keeps a non-breaking space, so it is not blank there
    expect(messageFor({ lastName: ' ' }, 'lastName')).toBeUndefined();
    expect(messageFor({ lastName: letters(255) }, 'lastName')).toBeUndefined();
    expect(messageFor({ lastName: letters(256) }, 'lastName')).toBe('At most 255 characters.');
  });

  test('facility scope has no rule', () => {
    expect(messageFor({ facilityScope: '' }, 'facilityScope')).toBeUndefined();
    expect(messageFor({ facilityScope: letters(300) }, 'facilityScope')).toBeUndefined();
  });
});

describe('updateProfileSchema', () => {
  test('the same rules for names and email', () => {
    const good = { firstName: 'U4', lastName: 'Check', email: 'a@b', facilityScope: '' };
    expect(updateProfileSchema.safeParse(good).success).toBe(true);
    expect(updateProfileSchema.safeParse({ ...good, firstName: ' ' }).success).toBe(false);
    expect(updateProfileSchema.safeParse({ ...good, email: 'a@' }).success).toBe(false);
  });
});
