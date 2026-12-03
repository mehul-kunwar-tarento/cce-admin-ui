import { act, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import type { PermissionInput } from '../api/types';
import { DOCTOR, SUPER_ADMIN_ROLE } from '../test/handlers/roles';
import {
  meRow,
  permissionsWithoutMeMenus,
  savingRolePermissions,
  savingRolePermissionsSyncFails,
} from '../test/handlers/rolePermissions';
import { recordRequests } from '../test/recordRequests';
import { renderHookWithProviders } from '../test/renderHookWithProviders';
import { server } from '../test/server';
import { useRolePermissions, useSavePermissions } from './useRolePermissions';

const ME_ROW: PermissionInput = {
  httpMethod: 'GET',
  uriPattern: '/admin/v1/me/**',
  description: null,
  resourceCategory: null,
};

const USERS_ROW: PermissionInput = {
  httpMethod: 'GET',
  uriPattern: '/admin/v1/users',
  description: 'List users',
  resourceCategory: 'Users',
};

// The role's rows and the save, side by side, so a test can see the rows reload after a save
function useRowsAndSave(roleId: string) {
  return {
    rows: useRolePermissions(roleId),
    save: useSavePermissions(),
  };
}

describe('useRolePermissions', () => {
  test("reads a role's permissions in saved order", async () => {
    const { result } = renderHookWithProviders(() => useRolePermissions(SUPER_ADMIN_ROLE.id));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const methods = result.current.data?.map((row) => row.httpMethod);
    expect(methods).toEqual(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']);
    expect(result.current.data?.[0]).toEqual({
      id: 1,
      httpMethod: 'GET',
      uriPattern: '/admin/v1/**',
      description: 'Read admin resources',
      resourceCategory: 'Admin',
    });
  });
});

describe('useSavePermissions', () => {
  test('sends the full list and refreshes only the permissions', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id/permissions');
    server.use(recorded.handler, ...savingRolePermissions(DOCTOR.id, [meRow(26)]));
    const { result, queryClient } = renderHookWithProviders(() => useRowsAndSave(DOCTOR.id));
    await waitFor(() => expect(result.current.rows.isSuccess).toBe(true));
    queryClient.setQueryData(['role', DOCTOR.id], 'one role');
    queryClient.setQueryData(['role', DOCTOR.id, 'menus'], 'its menus');

    act(() => {
      result.current.save.mutate({ roleId: DOCTOR.id, permissions: [ME_ROW, USERS_ROW] });
    });

    await waitFor(() => expect(result.current.save.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual({ permissions: [ME_ROW, USERS_ROW] });
    // Read again: the saved rows with their new ids
    expect(result.current.rows.data).toEqual([
      { id: 100, ...ME_ROW },
      { id: 101, ...USERS_ROW },
    ]);
    expect(queryClient.getQueryState(['role', DOCTOR.id])?.isInvalidated).toBe(false);
    expect(queryClient.getQueryState(['role', DOCTOR.id, 'menus'])?.isInvalidated).toBe(false);
  });

  test('502: the rows were saved, so it still refreshes', async () => {
    server.use(...savingRolePermissionsSyncFails(DOCTOR.id, [meRow(26)]));
    const { result } = renderHookWithProviders(() => useRowsAndSave(DOCTOR.id));
    await waitFor(() => expect(result.current.rows.isSuccess).toBe(true));

    act(() => {
      result.current.save.mutate({ roleId: DOCTOR.id, permissions: [ME_ROW, USERS_ROW] });
    });

    await waitFor(() => expect(result.current.save.isError).toBe(true));
    expect(result.current.save.error?.message).toBe(
      `Permissions saved. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/${DOCTOR.id}/sync.`,
    );
    expect(result.current.rows.data).toEqual([
      { id: 100, ...ME_ROW },
      { id: 101, ...USERS_ROW },
    ]);
  });

  test('me/menus row missing: the server message, nothing refreshed', async () => {
    server.use(permissionsWithoutMeMenus());
    const { result, queryClient } = renderHookWithProviders(() => useSavePermissions());
    queryClient.setQueryData(['role', DOCTOR.id, 'permissions'], 'its rows');

    act(() => {
      result.current.mutate({ roleId: DOCTOR.id, permissions: [USERS_ROW] });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe(
      'Every role must keep GET /admin/v1/me/menus, or its users cannot load their sidebar. Add it back to the list and save again. Nothing was changed.',
    );
    expect(queryClient.getQueryState(['role', DOCTOR.id, 'permissions'])?.isInvalidated).toBe(
      false,
    );
  });
});
