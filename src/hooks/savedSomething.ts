import { ApiError } from '../api/client';

// Did a save change the database? Yes when it succeeded, and also on a 502: the role was
// created or deleted, or its permissions saved, and only the Keycloak or gateway step after it
// failed.
export function savedSomething(error: Error | null): boolean {
  if (error === null) {
    return true;
  }
  return error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED';
}
