import { act, waitFor } from '@testing-library/react';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { describe, expect, test } from 'vitest';
import { ApiError } from '../api/client';
import type { Role } from '../api/types';
import {
  DOCTOR,
  NEW_ROLE_ID,
  NURSE,
  roleCreated,
  roleCreatedSyncFailed,
  roleDeleted,
  roleDeletedSyncFailed,
  roleInUse,
  roleNameTaken,
  roleSynced,
  roleUpdated,
  servedRoles,
} from '../test/handlers/roles';
import { recordRequests } from '../test/recordRequests';
import { renderHookWithProviders } from '../test/renderHookWithProviders';
import { server } from '../test/server';
import {
  useAllRoles,
  useCreateRole,
  useDeleteRole,
  useRole,
  useRoles,
  useSyncRole,
  useUpdateRole,
} from './useRoles';

function manyRoles(count: number): Role[] {
  const roles: Role[] = [];
  for (let i = 1; i <= count; i++) {
    const number = String(i).padStart(3, '0');
    roles.push({ ...NURSE, id: `role-${number}`, name: `ROLE_${number}` });
  }
  return roles;
}

// Puts something in the cache under each key a role save may refresh
function fillCache(queryClient: QueryClient) {
  queryClient.setQueryData(['roles', 1], 'first page');
  queryClient.setQueryData(['roles', 'all'], 'all roles');
  queryClient.setQueryData(['role', DOCTOR.id], 'one role');
  queryClient.setQueryData(['role', DOCTOR.id, 'menus'], 'its menus');
}

function isRefreshed(queryClient: QueryClient, key: QueryKey): boolean {
  return queryClient.getQueryState(key)?.isInvalidated === true;
}

describe('useRoles', () => {
  test('asks for one page of 20', async () => {
    const recorded = recordRequests('get', '*/admin/v1/roles');
    server.use(recorded.handler);

    const { result } = renderHookWithProviders(() => useRoles(2));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].search).toBe('?page=2&pageSize=20');
    expect(result.current.data).toEqual({ items: [], page: 2, pageSize: 20, total: 4 });
  });
});

describe('useAllRoles', () => {
  test('reads every page', async () => {
    const recorded = recordRequests('get', '*/admin/v1/roles');
    server.use(recorded.handler, ...servedRoles(manyRoles(150)));

    const { result } = renderHookWithProviders(() => useAllRoles());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls.map((url) => url.search)).toEqual([
      '?page=1&pageSize=100',
      '?page=2&pageSize=100',
    ]);
    expect(result.current.data).toHaveLength(150);
    expect(result.current.data?.[149].name).toBe('ROLE_150');
  });

  test('asks nothing while not enabled', async () => {
    const recorded = recordRequests('get', '*/admin/v1/roles');
    server.use(recorded.handler);

    const { result } = renderHookWithProviders(() => useAllRoles(false));

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(recorded.urls).toHaveLength(0);
    expect(result.current.fetchStatus).toBe('idle');
  });
});

describe('useRole', () => {
  test('unknown id gives the server message', async () => {
    const { result } = renderHookWithProviders(() => useRole('no-such-id'));

    await waitFor(() => expect(result.current.isError).toBe(true));
    const error = result.current.error as ApiError;
    expect(error.code).toBe('ROLE_NOT_FOUND');
    expect(error.message).toBe('No role with id no-such-id.');
  });
});

describe('useCreateRole', () => {
  test('sends the role and refreshes the roles after 201', async () => {
    const recorded = recordRequests('post', '*/admin/v1/roles');
    server.use(recorded.handler, roleCreated());
    const { result, queryClient } = renderHookWithProviders(() => useCreateRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ name: 'NURSE_LEAD', displayName: 'Nurse lead' });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual({ name: 'NURSE_LEAD', displayName: 'Nurse lead' });
    expect(result.current.data?.id).toBe(NEW_ROLE_ID);
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(true);
    expect(isRefreshed(queryClient, ['roles', 'all'])).toBe(true);
  });

  test('refreshes the roles after 502, because the role was saved', async () => {
    server.use(roleCreatedSyncFailed(NEW_ROLE_ID));
    const { result, queryClient } = renderHookWithProviders(() => useCreateRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ name: 'NURSE_LEAD', displayName: 'Nurse lead' });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).code).toBe('KEYCLOAK_SYNC_FAILED');
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(true);
  });

  test('refreshes nothing after 409', async () => {
    server.use(roleNameTaken('NURSE'));
    const { result, queryClient } = renderHookWithProviders(() => useCreateRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ name: 'NURSE', displayName: 'Nurse' });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe("A role named 'NURSE' already exists.");
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(false);
  });
});

describe('useUpdateRole', () => {
  test('sends both fields and refreshes the role and the list, not its menus', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id');
    server.use(recorded.handler, roleUpdated(DOCTOR));
    const { result, queryClient } = renderHookWithProviders(() => useUpdateRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({
        id: DOCTOR.id,
        changes: { displayName: 'Medical doctor', description: null },
      });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/roles/${DOCTOR.id}`);
    expect(recorded.bodies[0]).toEqual({ displayName: 'Medical doctor', description: null });
    expect(isRefreshed(queryClient, ['role', DOCTOR.id])).toBe(true);
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(true);
    expect(isRefreshed(queryClient, ['role', DOCTOR.id, 'menus'])).toBe(false);
  });
});

describe('useDeleteRole', () => {
  test('refreshes the roles after 204', async () => {
    server.use(roleDeleted());
    const { result, queryClient } = renderHookWithProviders(() => useDeleteRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(DOCTOR.id);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(true);
  });

  test('refreshes the roles after 502, because the role was deleted', async () => {
    server.use(roleDeletedSyncFailed('DOCTOR'));
    const { result, queryClient } = renderHookWithProviders(() => useDeleteRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(DOCTOR.id);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(true);
  });

  test('refreshes nothing when the role is in use', async () => {
    server.use(roleInUse('DOCTOR'));
    const { result, queryClient } = renderHookWithProviders(() => useDeleteRole());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(DOCTOR.id);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).code).toBe('ROLE_IN_USE');
    expect(isRefreshed(queryClient, ['roles', 1])).toBe(false);
  });
});

describe('useSyncRole', () => {
  test('posts to the role sync', async () => {
    const recorded = recordRequests('post', '*/admin/v1/roles/:id/sync');
    server.use(recorded.handler, roleSynced());
    const { result } = renderHookWithProviders(() => useSyncRole());

    act(() => {
      result.current.mutate(NEW_ROLE_ID);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/roles/${NEW_ROLE_ID}/sync`);
  });
});
