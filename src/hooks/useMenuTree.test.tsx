import { act, waitFor } from '@testing-library/react';
import type { QueryClient, QueryKey } from '@tanstack/react-query';
import { describe, expect, test } from 'vitest';
import { ApiError } from '../api/client';
import { getMenuTree } from '../api/menus';
import type { MenuItem, MenuRequest } from '../api/types';
import {
  duplicateKeyText,
  hasDetailsText,
  MENU_TEXTS,
  menuNotFoundText,
  NEW_MENU_ID,
  parentIsDetailText,
  savingMenus,
  SEED_COMPLIANCE,
  SEED_DASHBOARD,
  SEED_EXPORTS,
  SEED_MENUS,
  SEED_PATIENT_DETAIL,
  SEED_PROTOCOL_DETAIL,
  unknownParentText,
} from '../test/handlers/menus';
import { DOCTOR } from '../test/handlers/roles';
import { recordRequests } from '../test/recordRequests';
import { renderHookWithProviders } from '../test/renderHookWithProviders';
import { server } from '../test/server';
import { useCreateMenu, useMenuTree, useUpdateMenu } from './useMenuTree';

const OTHER_ID = '00000000-0000-4000-8000-000000000000';

const REPORTS: MenuRequest = {
  key: 'reports',
  label: 'Reports',
  path: '/reports',
  type: 'NAV',
  parentId: null,
  icon: null,
  sortOrder: 110,
  isActive: true,
};

// The complete request that saves this menu as it is
function requestOf(menu: MenuItem): MenuRequest {
  return {
    key: menu.key,
    label: menu.label,
    path: menu.path,
    type: menu.type,
    parentId: menu.parentId,
    icon: menu.icon,
    sortOrder: menu.sortOrder,
    isActive: menu.isActive,
  };
}

function keysOf(menus: MenuItem[]): string[] {
  const keys: string[] = [];
  for (const menu of menus) {
    keys.push(menu.key);
  }
  return keys;
}

// Puts something in the cache under the tree's key and under a role's menus
function fillCache(queryClient: QueryClient) {
  queryClient.setQueryData(['menus'], 'tree');
  queryClient.setQueryData(['role', DOCTOR.id, 'menus'], "a role's menus");
}

function isRefreshed(queryClient: QueryClient, key: QueryKey): boolean {
  return queryClient.getQueryState(key)?.isInvalidated === true;
}

describe('useMenuTree', () => {
  test('returns each NAV with its DETAIL menus', async () => {
    const { result } = renderHookWithProviders(() => useMenuTree());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const tree = result.current.data ?? [];
    expect(tree.map((menu) => menu.key)).toEqual(['dashboard', 'compliance', 'patients', 'events']);
    expect(tree[2].children.map((menu) => menu.key)).toEqual(['patient-detail']);
    expect(tree[3].isActive).toBe(false);
  });

  test('the seed: 10 NAVs in sidebar order, DETAILs under Compliance and Patients', async () => {
    server.use(...savingMenus(SEED_MENUS));
    const { result } = renderHookWithProviders(() => useMenuTree());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const tree = result.current.data ?? [];
    expect(keysOf(tree)).toEqual([
      'dashboard',
      'compliance',
      'facilities',
      'practitioners',
      'deviations',
      'patients',
      'intelligence',
      'events',
      'ingestion',
      'exports',
    ]);
    expect(keysOf(tree[1].children)).toEqual(['protocol-detail']);
    expect(keysOf(tree[5].children)).toEqual(['patient-detail']);
  });
});

describe('useCreateMenu', () => {
  test('sends the menu, and after 201 refreshes only the tree', async () => {
    const recorded = recordRequests('post', '*/admin/v1/menus');
    server.use(recorded.handler, ...savingMenus(SEED_MENUS));
    const { result, queryClient } = renderHookWithProviders(() => useCreateMenu());
    fillCache(queryClient);

    act(() => {
      result.current.mutate(REPORTS);
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.bodies[0]).toEqual(REPORTS);
    expect(result.current.data).toEqual({ ...REPORTS, id: NEW_MENU_ID, children: [] });
    expect(isRefreshed(queryClient, ['menus'])).toBe(true);
    expect(isRefreshed(queryClient, ['role', DOCTOR.id, 'menus'])).toBe(false);
    const tree = await getMenuTree();
    expect(tree[tree.length - 1].key).toBe('reports');
  });

  test('existing key: 409 with the server text, nothing refreshed', async () => {
    server.use(...savingMenus(SEED_MENUS));
    const { result, queryClient } = renderHookWithProviders(() => useCreateMenu());
    fillCache(queryClient);

    act(() => {
      result.current.mutate({ ...REPORTS, key: 'dashboard' });
    });

    await waitFor(() => expect(result.current.isError).toBe(true));
    const error = result.current.error as ApiError;
    expect(error.status).toBe(409);
    expect(error.code).toBe('DUPLICATE_MENU_KEY');
    expect(error.message).toBe(duplicateKeyText('dashboard'));
    expect(isRefreshed(queryClient, ['menus'])).toBe(false);
  });
});

interface RefusedCase {
  name: string;
  id: string;
  menu: MenuRequest;
  status: number;
  code: string;
  message: string;
}

// Each rule the server checks on an edit, in its order; every one is refused and saves nothing
const REFUSED_EDITS: RefusedCase[] = [
  {
    name: 'unknown id',
    id: OTHER_ID,
    menu: requestOf(SEED_DASHBOARD),
    status: 404,
    code: 'MENU_NOT_FOUND',
    message: menuNotFoundText(OTHER_ID),
  },
  {
    name: 'key changed',
    id: SEED_DASHBOARD.id,
    menu: { ...requestOf(SEED_DASHBOARD), key: 'home' },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: MENU_TEXTS.keyChanged,
  },
  {
    name: 'isActive left out',
    id: SEED_DASHBOARD.id,
    menu: { ...requestOf(SEED_DASHBOARD), isActive: undefined } as unknown as MenuRequest,
    status: 400,
    code: 'VALIDATION_ERROR',
    message: MENU_TEXTS.isActiveMissing,
  },
  {
    name: 'own parent',
    id: SEED_DASHBOARD.id,
    menu: { ...requestOf(SEED_DASHBOARD), type: 'DETAIL', parentId: SEED_DASHBOARD.id },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: MENU_TEXTS.ownParent,
  },
  {
    name: 'NAV with a parent',
    id: SEED_DASHBOARD.id,
    menu: { ...requestOf(SEED_DASHBOARD), parentId: SEED_COMPLIANCE.id },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: MENU_TEXTS.navWithParent,
  },
  {
    name: 'DETAIL without a parent',
    id: SEED_PROTOCOL_DETAIL.id,
    menu: { ...requestOf(SEED_PROTOCOL_DETAIL), parentId: null },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: MENU_TEXTS.detailWithoutParent,
  },
  {
    name: 'unknown parent',
    id: SEED_PROTOCOL_DETAIL.id,
    menu: { ...requestOf(SEED_PROTOCOL_DETAIL), parentId: OTHER_ID },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: unknownParentText(OTHER_ID),
  },
  {
    name: 'parent is a DETAIL',
    id: SEED_PATIENT_DETAIL.id,
    menu: { ...requestOf(SEED_PATIENT_DETAIL), parentId: SEED_PROTOCOL_DETAIL.id },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: parentIsDetailText('protocol-detail'),
  },
  {
    name: 'a NAV with DETAILs becoming a DETAIL',
    id: SEED_COMPLIANCE.id,
    menu: { ...requestOf(SEED_COMPLIANCE), type: 'DETAIL', parentId: SEED_DASHBOARD.id },
    status: 400,
    code: 'VALIDATION_ERROR',
    message: hasDetailsText('compliance'),
  },
];

describe('useUpdateMenu', () => {
  test('sends the complete menu to its id, and after 200 refreshes only the tree', async () => {
    const recorded = recordRequests('put', '*/admin/v1/menus/:id');
    server.use(recorded.handler, ...savingMenus(SEED_MENUS));
    const { result, queryClient } = renderHookWithProviders(() => useUpdateMenu());
    fillCache(queryClient);
    const deactivated = { ...requestOf(SEED_EXPORTS), isActive: false };

    act(() => {
      result.current.mutate({ id: SEED_EXPORTS.id, menu: deactivated });
    });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/menus/${SEED_EXPORTS.id}`);
    expect(recorded.bodies[0]).toEqual(deactivated);
    expect(result.current.data).toEqual({ ...SEED_EXPORTS, isActive: false });
    expect(isRefreshed(queryClient, ['menus'])).toBe(true);
    expect(isRefreshed(queryClient, ['role', DOCTOR.id, 'menus'])).toBe(false);
    const tree = await getMenuTree();
    expect(tree[tree.length - 1].isActive).toBe(false);
  });

  for (const refusedEdit of REFUSED_EDITS) {
    test(`${refusedEdit.name}: the server text, nothing refreshed`, async () => {
      server.use(...savingMenus(SEED_MENUS));
      const { result, queryClient } = renderHookWithProviders(() => useUpdateMenu());
      fillCache(queryClient);
      const before = await getMenuTree();

      act(() => {
        result.current.mutate({ id: refusedEdit.id, menu: refusedEdit.menu });
      });

      await waitFor(() => expect(result.current.isError).toBe(true));
      const error = result.current.error as ApiError;
      expect(error.status).toBe(refusedEdit.status);
      expect(error.code).toBe(refusedEdit.code);
      expect(error.message).toBe(refusedEdit.message);
      expect(isRefreshed(queryClient, ['menus'])).toBe(false);
      expect(await getMenuTree()).toEqual(before);
    });
  }
});
