import { http, HttpResponse } from 'msw';
import type { MenuItem, RoleMenuItem } from '../../api/types';
import { serviceError } from './answers';
import { DASHBOARD, MENU_TREE, PATIENTS } from './menus';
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

function menuById(id: string): MenuItem | undefined {
  for (const nav of MENU_TREE) {
    if (nav.id === id) {
      return nav;
    }
    for (const detail of nav.children) {
      if (detail.id === id) {
        return detail;
      }
    }
  }
  return undefined;
}

// A role's menus that a save really changes: the next read returns what was saved, and the
// answer warns about each DETAIL saved without its NAV, as the service does
export function savingRoleMenus(roleId: string, start: MenuItem[]) {
  let current: MenuItem[] = [...start];
  return [
    http.get('*/admin/v1/roles/:id/menus', ({ params }) => {
      const items: RoleMenuItem[] = [];
      if (params.id === roleId) {
        for (const menu of current) {
          items.push(asRoleMenu(menu));
        }
      }
      return HttpResponse.json({ data: items });
    }),
    http.put('*/admin/v1/roles/:id/menus', async ({ request }) => {
      const body = (await request.json()) as { menuIds: string[] };
      const saved: MenuItem[] = [];
      for (const id of body.menuIds) {
        const menu = menuById(id);
        if (menu !== undefined) {
          saved.push(menu);
        }
      }
      current = saved;
      return HttpResponse.json({
        data: { menus: saved.map(asRoleMenu), warnings: warningsFor(saved) },
      });
    }),
  ];
}

function warningsFor(saved: MenuItem[]): string[] {
  const warnings: string[] = [];
  for (const menu of saved) {
    if (menu.parentId === null) {
      continue;
    }
    const parent = menuById(menu.parentId);
    if (parent !== undefined && !saved.includes(parent)) {
      warnings.push(detailWithoutParentWarning(menu.key, parent.key));
    }
  }
  return warnings;
}

// The service's warning for a DETAIL saved without its NAV
export function detailWithoutParentWarning(detailKey: string, parentKey: string): string {
  return `DETAIL '${detailKey}' given without its parent '${parentKey}'; users get it only if another of their roles gives '${parentKey}'.`;
}
