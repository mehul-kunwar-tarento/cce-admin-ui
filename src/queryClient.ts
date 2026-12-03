import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './api/client';

const FRESH_FOR_MS = 30_000;

// A 4xx answer (no permission, not found, bad request) won't change if asked again
function isClientError(error: Error): boolean {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}

function shouldRetryRead(failureCount: number, error: Error): boolean {
  if (isClientError(error)) {
    return false;
  }
  return failureCount < 1;
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: FRESH_FOR_MS,
        refetchOnWindowFocus: false,
        retry: shouldRetryRead,
      },
      // A save may have reached Keycloak or the gateway; never repeat it on its own
      mutations: { retry: false },
    },
  });
}
