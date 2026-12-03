import { http, HttpResponse } from 'msw';
import type { HttpMethod, Permission, PermissionInput } from '../../api/types';
import { GATEWAY_DOWN, serviceError } from './answers';
import { DOCTOR, NURSE, PHARMACIST, roleNotFound, SUPER_ADMIN_ROLE } from './roles';

function permission(
  id: number,
  httpMethod: HttpMethod,
  uriPattern: string,
  description: string | null,
  resourceCategory: string | null,
): Permission {
  return {
    id: id,
    httpMethod: httpMethod,
    uriPattern: uriPattern,
    description: description,
    resourceCategory: resourceCategory,
  };
}

// The row every new role gets, so its users can load their sidebar
export function meRow(id: number): Permission {
  return permission(id, 'GET', '/admin/v1/me/**', null, null);
}

// SUPER_ADMIN's five rows, as the local database has them
export const SUPER_ADMIN_PERMISSIONS: Permission[] = [
  permission(1, 'GET', '/admin/v1/**', 'Read admin resources', 'Admin'),
  permission(2, 'POST', '/admin/v1/**', 'Create admin resources', 'Admin'),
  permission(3, 'PUT', '/admin/v1/**', 'Replace admin resources', 'Admin'),
  permission(4, 'PATCH', '/admin/v1/**', 'Update admin resources', 'Admin'),
  permission(5, 'DELETE', '/admin/v1/**', 'Delete admin resources', 'Admin'),
];

const ROWS_BY_ROLE: Record<string, Permission[]> = {
  [DOCTOR.id]: [meRow(26)],
  [NURSE.id]: [meRow(27)],
  [PHARMACIST.id]: [meRow(28)],
  [SUPER_ADMIN_ROLE.id]: SUPER_ADMIN_PERMISSIONS,
};

// GET /roles/{id}/permissions over the given rows; an unknown role is a 404
export function servedRolePermissions(rowsByRole: Record<string, Permission[]>) {
  return http.get('*/admin/v1/roles/:id/permissions', ({ params }) => {
    const rows = rowsByRole[String(params.id)];
    if (rows === undefined) {
      return roleNotFound(String(params.id));
    }
    return HttpResponse.json({ data: rows });
  });
}

export const rolePermissionsHandlers = [servedRolePermissions(ROWS_BY_ROLE)];

// A role's rows that a save really changes: the next read returns what was saved, with new ids.
// Other roles are left to the default reads.
export function savingRolePermissions(roleId: string, start: Permission[]) {
  return savingPair(roleId, start, false);
}

// The same, but the gateway sync after the save fails: the rows are saved all the same
export function savingRolePermissionsSyncFails(roleId: string, start: Permission[]) {
  return savingPair(roleId, start, true);
}

function savingPair(roleId: string, start: Permission[], syncFails: boolean) {
  let current: Permission[] = [...start];
  let nextId = 100;
  return [
    http.get('*/admin/v1/roles/:id/permissions', ({ params }) => {
      if (params.id !== roleId) {
        // No answer here: the next matching handler answers
        return;
      }
      return HttpResponse.json({ data: current });
    }),
    http.put('*/admin/v1/roles/:id/permissions', async ({ request }) => {
      const body = (await request.json()) as { permissions: PermissionInput[] };
      const saved: Permission[] = [];
      for (const row of withoutRepeats(body.permissions)) {
        saved.push({ id: nextId, ...row });
        nextId++;
      }
      current = saved;
      if (syncFails) {
        return permissionsSavedSyncFailedAnswer(roleId);
      }
      return HttpResponse.json({ data: saved });
    }),
  ];
}

// As the service does: each method + pattern once, the first one kept
function withoutRepeats(rows: PermissionInput[]): PermissionInput[] {
  const seen = new Set<string>();
  const kept: PermissionInput[] = [];
  for (const row of rows) {
    const door = `${row.httpMethod} ${row.uriPattern}`;
    if (!seen.has(door)) {
      seen.add(door);
      kept.push(row);
    }
  }
  return kept;
}

function permissionsSavedSyncFailedAnswer(roleId: string) {
  return serviceError(
    502,
    'KEYCLOAK_SYNC_FAILED',
    `Permissions saved. ${GATEWAY_DOWN} Retry with POST /admin/v1/roles/${roleId}/sync.`,
  );
}

export function permissionsEmptyList() {
  return http.put('*/admin/v1/roles/:id/permissions', () => {
    return serviceError(
      400,
      'VALIDATION_ERROR',
      'A role needs at least one permission: GET /admin/v1/me/menus, so its users can load their sidebar. Nothing was changed.',
    );
  });
}

export function permissionsWithoutMeMenus() {
  return http.put('*/admin/v1/roles/:id/permissions', () => {
    return serviceError(
      400,
      'VALIDATION_ERROR',
      'Every role must keep GET /admin/v1/me/menus, or its users cannot load their sidebar. Add it back to the list and save again. Nothing was changed.',
    );
  });
}

// e.g. "Invalid request: permissions[1].uriPattern must start with /."
export function permissionsBadRow(message: string) {
  return http.put('*/admin/v1/roles/:id/permissions', () => {
    return serviceError(400, 'VALIDATION_ERROR', message);
  });
}

export function permissionsOfSystemRole(name: string) {
  return http.put('*/admin/v1/roles/:id/permissions', () => {
    return serviceError(
      409,
      'SYSTEM_ROLE_IMMUTABLE',
      `'${name}' is a system role and can't be changed or deleted.`,
    );
  });
}
