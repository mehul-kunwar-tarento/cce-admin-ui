import { http, HttpResponse } from 'msw';
import type { MenuItem, RoleMenuItem } from '../../api/types';
import { serviceError } from './answers';
import { DASHBOARD, PATIENTS } from './menus';
import { DOCTOR } from './roles';

// A menu as GET /roles/{id}/menus lists it
export function asRoleMenu(menu: MenuItem): RoleMenuItem {
  return {
    id: menu.id,
    key: menu.key,
    label: menu.label,
    type: menu.type,
    parentId: menu.parentId,
  };
}

// DOCTOR has Dashboard and Patients; every other role has none
export function servedRoleMenus(roleId: string, menus: MenuItem[]) {
  return http.get('*/admin/v1/roles/:id/menus', ({ params }) => {
    const items: RoleMenuItem[] = [];
    if (params.id === roleId) {
      for (const menu of menus) {
        items.push(asRoleMenu(menu));
      }
    }
    return HttpResponse.json({ data: items });
  });
}

export const roleMenusHandlers = [servedRoleMenus(DOCTOR.id, [DASHBOARD, PATIENTS])];

// PUT /roles/{id}/menus: 200 with the saved set and the given warnings
export function roleMenusSaved(saved: MenuItem[], warnings: string[]) {
  return http.put('*/admin/v1/roles/:id/menus', () => {
    const menus: RoleMenuItem[] = [];
    for (const menu of saved) {
      menus.push(asRoleMenu(menu));
    }
    return HttpResponse.json({ data: { menus: menus, warnings: warnings } });
  });
}

export function roleMenusUnknownIds(ids: string[]) {
  return http.put('*/admin/v1/roles/:id/menus', () => {
    return serviceError(
      400,
      'VALIDATION_ERROR',
      `Unknown menu id(s): ${ids.join(', ')}. Nothing was changed.`,
    );
  });
}

// The service's warning for a DETAIL saved without its NAV
export function detailWithoutParentWarning(detailKey: string, parentKey: string): string {
  return `DETAIL '${detailKey}' given without its parent '${parentKey}'; users get it only if another of their roles gives '${parentKey}'.`;
}
