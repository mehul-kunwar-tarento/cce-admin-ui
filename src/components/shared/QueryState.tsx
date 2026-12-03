import type { ReactNode } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '../../api/client';
import { ErrorNotice } from './ErrorNotice';
import { ForbiddenNotice } from './ForbiddenNotice';
import { LoadingSpinner } from './LoadingSpinner';
import { SyncFailedBanner } from './SyncFailedBanner';

interface QueryStateProps<T> {
  query: UseQueryResult<T, Error>;
  forbiddenAction: string; // finishes "You don't have permission to …"
  children: (data: T) => ReactNode; // drawn only when the data is there
}

// The spinner while loading, the right notice for an error, or the content
export function QueryState<T>({ query, forbiddenAction, children }: QueryStateProps<T>) {
  if (query.isPending) {
    return <LoadingSpinner />;
  }
  if (query.isError) {
    return <QueryError error={query.error} forbiddenAction={forbiddenAction} />;
  }
  return <>{children(query.data)}</>;
}

// A failed read is shown where the data would have been, never as a full-page error
function QueryError({ error, forbiddenAction }: { error: Error; forbiddenAction: string }) {
  if (error instanceof ApiError && error.code === 'FORBIDDEN') {
    return <ForbiddenNotice action={forbiddenAction} serverMessage={error.message} />;
  }
  if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
    return <SyncFailedBanner message={error.message} />;
  }
  return <ErrorNotice message={error.message} />;
}
