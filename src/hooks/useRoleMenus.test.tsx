import { act, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { DASHBOARD, PATIENT_DETAIL, PATIENTS } from '../test/handlers/menus';
import {
  detailWithoutParentWarning,
  roleMenusSaved,
  roleMenusUnknownIds,
} from '../test/handlers/roleMenus';
import { DOCTOR } from '../test/handlers/roles';
import { recordRequests } from '../test/recordRequests';
import { renderHookWithProviders } from '../test/renderHookWithProviders';
import { server } from '../test/server';
import { useRoleMenus, useSaveRoleMenus } from './useRoleMenus';

describe('useRoleMenus', () => {
  test("reads a role's menus", async () => {
    const { result } = renderHookWithProviders(() => useRoleMenus(DOCTOR.id));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(result.current.data?.map((menu) => menu.key)).toEqual(['dashboard', 'patients']);
  });
});

describe('useSaveRoleMenus', () => {
  test('sends the full set and refreshes the role menus', async () => {
    const warning = detailWithoutParentWarning('patient-detail', 'patients');
    const recorded = recordRequests('put', '*/admin/v1/roles/:id/menus');
    server.use(recorded.handler, roleMenusSaved([DASHBOARD, PATIENT_DETAIL], [warning]));
    const { result, queryClient } = renderHookWithProviders(() => useSaveRoleMenus());
    queryClient.setQueryData(['role', DOCTOR.id], 'one role');
    queryClient.setQueryData(['role', DOCTOR.id, 'menus'], 'its menus');

    act(() => {
      result.current.mutate({ roleId: DOCTOR.id, menuIds: [DASHBOARD.id, PATIENT_DETAIL.id] });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual({ menuIds: [DASHBOARD.id, PATIENT_DETAIL.id] });
    expect(result.current.data?.warnings).toEqual([warning]);
    expect(queryClient.getQueryState(['role', DOCTOR.id, 'menus'])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['role', DOCTOR.id])?.isInvalidated).toBe(false);
  });

  test('unknown ids: the server message, nothing refreshed', async () => {
    server.use(roleMenusUnknownIds(['bad-id']));
    const { result, queryClient } = renderHookWithProviders(() => useSaveRoleMenus());
    queryClient.setQueryData(['role', DOCTOR.id, 'menus'], 'its menus');

    act(() => {
      result.current.mutate({ roleId: DOCTOR.id, menuIds: [PATIENTS.id, 'bad-id'] });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error?.message).toBe('Unknown menu id(s): bad-id. Nothing was changed.');
    expect(queryClient.getQueryState(['role', DOCTOR.id, 'menus'])?.isInvalidated).toBe(false);
  });
});
