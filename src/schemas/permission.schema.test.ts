import { describe, expect, test } from 'vitest';
import { permissionsSchema } from './permission';

function row(uriPattern: string, resourceCategory = '', httpMethod = 'GET') {
  return {
    httpMethod: httpMethod,
    uriPattern: uriPattern,
    description: '',
    resourceCategory: resourceCategory,
  };
}

function check(rows: unknown[]) {
  return permissionsSchema.safeParse({ permissions: rows });
}

function firstMessage(result: { success: boolean; error?: { issues: { message: string }[] } }) {
  return result.error?.issues[0].message;
}

describe('permission row: URI pattern', () => {
  test('512 characters pass, 513 fail', () => {
    expect(check([row('/' + 'a'.repeat(511))]).success).toBe(true);

    const result = check([row('/' + 'a'.repeat(512))]);
    expect(result.success).toBe(false);
    expect(firstMessage(result)).toBe('At most 512 characters.');
  });

  test('must start with /', () => {
    expect(firstMessage(check([row('admin/x')]))).toBe('Must start with /.');
  });

  test('blank is required', () => {
    expect(firstMessage(check([row('')]))).toBe('URI pattern is required.');
    expect(firstMessage(check([row('   ')]))).toBe('URI pattern is required.');
  });

  test('checked after trimming, as the server does', () => {
    expect(check([row('  /admin/v1/users  ')]).success).toBe(true);
    expect(check([row(' /' + 'a'.repeat(511) + ' ')]).success).toBe(true);
  });

  test('the error names the row it belongs to', () => {
    const result = check([row('/admin/v1/me/**'), row('admin/x')]);
    expect(result.error?.issues[0].path).toEqual(['permissions', 1, 'uriPattern']);
  });
});

describe('permission row: method, category, description', () => {
  test('only the five methods pass', () => {
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      expect(check([row('/x', '', method)]).success).toBe(true);
    }
    expect(firstMessage(check([row('/x', '', 'FETCH')]))).toBe(
      'Choose GET, POST, PUT, PATCH or DELETE.',
    );
  });

  test('category: 255 characters pass, 256 fail', () => {
    expect(check([row('/x', 'c'.repeat(255))]).success).toBe(true);
    expect(firstMessage(check([row('/x', 'c'.repeat(256))]))).toBe('At most 255 characters.');
  });

  test('description has no limit', () => {
    const long = { ...row('/x'), description: 'd'.repeat(5000) };
    expect(check([long]).success).toBe(true);
  });
});

describe('permission list', () => {
  test('an empty list fails', () => {
    expect(firstMessage(check([]))).toBe('Add at least one row');
  });
});
