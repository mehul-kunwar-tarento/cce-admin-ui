import { describe, expect, test } from 'vitest';
import { ApiError } from './api/client';
import { createQueryClient } from './queryClient';

type RetryRule = (failureCount: number, error: Error) => boolean;

function readRetryRule(): RetryRule {
  return createQueryClient().getDefaultOptions().queries!.retry as RetryRule;
}

describe('createQueryClient', () => {
  test('no retry for 4xx', () => {
    const retry = readRetryRule();

    expect(retry(0, new ApiError(403, 'FORBIDDEN', 'Access denied'))).toBe(false);
    expect(retry(0, new ApiError(404, 'ROLE_NOT_FOUND', 'No role'))).toBe(false);
    expect(retry(0, new ApiError(401, 'UNAUTHENTICATED', 'Missing or invalid token.'))).toBe(false);
  });

  test('one retry for other failures', () => {
    const retry = readRetryRule();
    const noAnswer = new ApiError(0, 'NETWORK_ERROR', 'Could not reach the server.');
    const serverError = new ApiError(500, 'INTERNAL_ERROR', 'Something went wrong');

    expect(retry(0, noAnswer)).toBe(true);
    expect(retry(1, noAnswer)).toBe(false);
    expect(retry(0, serverError)).toBe(true);
    expect(retry(1, serverError)).toBe(false);
  });

  test('saves are never retried', () => {
    expect(createQueryClient().getDefaultOptions().mutations!.retry).toBe(false);
  });

  test('fresh for 30 s, no reload on tab focus', () => {
    const queries = createQueryClient().getDefaultOptions().queries!;

    expect(queries.staleTime).toBe(30_000);
    expect(queries.refetchOnWindowFocus).toBe(false);
  });
});
