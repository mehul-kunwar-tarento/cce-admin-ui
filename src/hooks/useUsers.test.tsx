import { act, waitFor } from '@testing-library/react';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { describe, expect, test } from 'vitest';
import { ApiError } from '../api/client';
import type { UpdateUserRequest } from '../api/types';
import { DOCTOR, NURSE, PHARMACIST } from '../test/handlers/roles';
import {
  ALICE,
  CREATE_502,
  createFailed,
  NEW_USER_ID,
  OWN_STATUS,
  PROFILE_502,
  profileFailed,
  ROLES_502,
  rolesFailed,
  savingUsers,
  SUPERADMIN_USER,
  USERS,
} from '../test/handlers/users';
import { recordRequests } from '../test/recordRequests';
import { renderHookWithProviders } from '../test/renderHookWithProviders';
import { server } from '../test/server';
import {
  useChangeUserRoles,
  useChangeUserStatus,
  useCreateUser,
  useResetPassword,
  useUpdateUser,
  useUser,
  useUsers,
} from './useUsers';

const OTHER_ID = '00000000-0000-4000-8000-000000000000';

const NEW_USER = {
  username: 'U4_Check',
  email: 'U4_Check@cce.local',
  firstName: 'U4',
  lastName: 'Check',
  roleIds: [DOCTOR.id, NURSE.id],
};

const ALICE_PROFILE: UpdateUserRequest = {
  firstName: 'Alice',
  lastName: 'Otieno',
  email: 'alice.o@example.org',
  facilityScope: null,
};

// Puts something in the cache under each key a user save may refresh
function fillCache(queryClient: QueryClient) {
  queryClient.setQueryData(['users', { page: 1 }], 'first page');
  queryClient.setQueryData(['users', { page: 1, status: 'ACTIVE' }], 'active users');
  queryClient.setQueryData(['user', ALICE.id], 'alice');
  queryClient.setQueryData(['user', OTHER_ID], 'another user');
}

function isRefreshed(queryClient: QueryClient, key: QueryKey): boolean {
  return queryClient.getQueryState(key)?.isInvalidated === true;
}

function expectNothingRefreshed(queryClient: QueryClient) {
  expect(isRefreshed(queryClient, ['users', { page: 1 }])).toBe(false);
  expect(isRefreshed(queryClient, ['user', ALICE.id])).toBe(false);
}

describe('useUsers', () => {
  test('sends the page, 20 a page and each filter, and leaves out empty ones', async () => {
    const recorded = recordRequests('get', '*/admin/v1/users');
    server.use(recorded.handler);

    const { result } = renderHookWithProviders(() =>
      useUsers({ page: 1, q: '', status: 'ACTIVE', roleId: DOCTOR.id, facilityScope: 'KE-002' }),
    );

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].search).toBe(
      `?page=1&pageSize=20&status=ACTIVE&roleId=${DOCTOR.id}&facilityScope=KE-002`,
    );
    expect(result.current.data?.items).toEqual([ALICE]);
  });

  test('the first page of all users', async () => {
    const { result } = renderHookWithProviders(() => useUsers({ page: 1 }));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual({ items: USERS, page: 1, pageSize: 20, total: 6 });
  });
});

describe('useUser', () => {
  test('reads one user', async () => {
    const { result } = renderHookWithProviders(() => useUser(ALICE.id));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data).toEqual(ALICE);
  });

  test('unknown id gives the server message', async () => {
    const { result } = renderHookWithProviders(() => useUser(OTHER_ID));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).code).toBe('USER_NOT_FOUND');
    expect(result.current.error?.message).toBe(`No user with id ${OTHER_ID}.`);
  });
});

describe('useCreateUser', () => {
  test('sends the user and refreshes the lists after 201', async () => {
    const recorded = recordRequests('post', '*/admin/v1/users');
    server.use(recorded.handler, ...savingUsers(USERS));
    const { result, queryClient } = renderHookWithProviders(() => useCreateUser());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(NEW_USER);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual(NEW_USER);
    expect(result.current.data).toEqual({
      id: NEW_USER_ID,
      username: 'u4_check',
      email: 'u4_check@cce.local',
      status: 'ACTIVE',
      roles: [
        { id: DOCTOR.id, name: 'DOCTOR', displayName: 'Doctor' },
        { id: NURSE.id, name: 'NURSE', displayName: 'Nurse' },
      ],
    });
    expect(isRefreshed(queryClient, ['users', { page: 1 }])).toBe(true);
    expect(isRefreshed(queryClient, ['users', { page: 1, status: 'ACTIVE' }])).toBe(true);
  });

  test('refreshes nothing after 502, because no user was created', async () => {
    server.use(createFailed(CREATE_502.notSaved));
    const { result, queryClient } = renderHookWithProviders(() => useCreateUser());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(NEW_USER);
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).code).toBe('KEYCLOAK_SYNC_FAILED');
    expect(result.current.error?.message).toBe(CREATE_502.notSaved);
    expectNothingRefreshed(queryClient);
  });
});

describe('useUpdateUser', () => {
  test('sends the whole profile and refreshes that user and the lists', async () => {
    const recorded = recordRequests('put', '*/admin/v1/users/:id');
    server.use(recorded.handler, ...savingUsers(USERS));
    const { result, queryClient } = renderHookWithProviders(() => useUpdateUser());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ id: ALICE.id, profile: ALICE_PROFILE });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/users/${ALICE.id}`);
    expect(recorded.bodies[0]).toEqual(ALICE_PROFILE);
    expect(result.current.data?.firstName).toBe('Alice');
    expect(result.current.data?.facilityScope).toBeNull();
    expect(isRefreshed(queryClient, ['user', ALICE.id])).toBe(true);
    expect(isRefreshed(queryClient, ['users', { page: 1 }])).toBe(true);
    expect(isRefreshed(queryClient, ['user', OTHER_ID])).toBe(false);
  });

  test('refreshes nothing after a partly applied 502', async () => {
    server.use(profileFailed(PROFILE_502.partly));
    const { result, queryClient } = renderHookWithProviders(() => useUpdateUser());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ id: ALICE.id, profile: ALICE_PROFILE });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(PROFILE_502.partly);
    expectNothingRefreshed(queryClient);
  });
});

// The list and the status change side by side, so a test can see the list read again
function useListAndStatus() {
  return {
    list: useUsers({ page: 1 }),
    changeStatus: useChangeUserStatus(),
  };
}

describe('useChangeUserStatus', () => {
  test('sends the status and the list read again shows it', async () => {
    const recorded = recordRequests('patch', '*/admin/v1/users/:id/status');
    server.use(recorded.handler, ...savingUsers(USERS));
    const { result } = renderHookWithProviders(() => useListAndStatus());
    await waitFor(() => expect(result.current.list.isSuccess).toBe(true));

    act(() => {
      result.current.changeStatus.mutate({ id: ALICE.id, status: 'INACTIVE' });
    });

    await waitFor(() => expect(result.current.changeStatus.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual({ status: 'INACTIVE' });
    // The hook waits for the read, so the list is already the new one
    expect(result.current.list.data?.items[0].status).toBe('INACTIVE');
  });

  test('own status: the server message, nothing refreshed', async () => {
    server.use(...savingUsers(USERS));
    const { result, queryClient } = renderHookWithProviders(() => useChangeUserStatus());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ id: SUPERADMIN_USER.id, status: 'INACTIVE' });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect((result.current.error as ApiError).code).toBe('VALIDATION_ERROR');
    expect(result.current.error?.message).toBe(OWN_STATUS);
    expectNothingRefreshed(queryClient);
  });
});

describe('useChangeUserRoles', () => {
  test('sends the full set and refreshes that user and the lists', async () => {
    const recorded = recordRequests('put', '*/admin/v1/users/:id/roles');
    server.use(recorded.handler, ...savingUsers(USERS));
    const { result, queryClient } = renderHookWithProviders(() => useChangeUserRoles());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ id: ALICE.id, roleIds: [NURSE.id, PHARMACIST.id] });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual({ roleIds: [NURSE.id, PHARMACIST.id] });
    expect(result.current.data?.roles.map((role) => role.name)).toEqual(['NURSE', 'PHARMACIST']);
    expect(isRefreshed(queryClient, ['user', ALICE.id])).toBe(true);
    expect(isRefreshed(queryClient, ['users', { page: 1 }])).toBe(true);
  });

  test('refreshes nothing after a partly applied 502', async () => {
    server.use(rolesFailed(ROLES_502.partly));
    const { result, queryClient } = renderHookWithProviders(() => useChangeUserRoles());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ id: ALICE.id, roleIds: [NURSE.id] });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(ROLES_502.partly);
    expectNothingRefreshed(queryClient);
  });
});

describe('useResetPassword', () => {
  test('posts with no body; 204 refreshes nothing', async () => {
    const recorded = recordRequests('post', '*/admin/v1/users/:id/reset-password');
    server.use(recorded.handler, ...savingUsers(USERS));
    const { result, queryClient } = renderHookWithProviders(() => useResetPassword());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(ALICE.id);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/users/${ALICE.id}/reset-password`);
    expect(recorded.bodies).toEqual([]);
    expectNothingRefreshed(queryClient);
  });
});
