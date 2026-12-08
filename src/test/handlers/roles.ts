import { http, HttpResponse } from 'msw';
import type { CreateRoleRequest, Role, UpdateRoleRequest } from '../../api/types';
import { GATEWAY_DOWN, gatewayForbidden, serviceError } from './answers';

const CREATED_AT = '2026-11-20T09:00:00Z';

function role(id: string, name: string, displayName: string, isSystem: boolean): Role {
  return {
    id: id,
    name: name,
    displayName: displayName,
    description: null,
    isSystem: isSystem,
    createdAt: CREATED_AT,
    updatedAt: CREATED_AT,
  };
}

export const DOCTOR = role('3f1a6c2e-8b4d-4e9f-a1c7-5d2e8f0b6a91', 'DOCTOR', 'Doctor', false);
export const NURSE = role('7c9e2b4a-1d3f-4a8e-b6c5-0f2d4e6a8b13', 'NURSE', 'Nurse', false);
export const PHARMACIST = role('a4d8f1c3-6e2b-4b7a-9c0d-3e5f7a9b1c24', 'PHARMACIST', 'Pharmacist', false);
export const SUPER_ADMIN_ROLE = {
  ...role('e0b3c5d7-9f1a-4c2e-8d4b-6a8c0e2f4b35', 'SUPER_ADMIN', 'Super admin', true),
  description: 'Full access to the admin console',
};

// A→Z by name, as the service sorts them
export const ROLES: Role[] = [DOCTOR, NURSE, PHARMACIST, SUPER_ADMIN_ROLE];

// The id the fake service gives a newly created role
export const NEW_ROLE_ID = 'c6f0a2e4-b8d1-4f3a-a5c7-9e1b3d5f7a46';

export function numberParam(url: URL, name: string, fallback: number): number {
  const value = url.searchParams.get(name);
  if (value === null) {
    return fallback;
  }
  return Number(value);
}

function pageOf(roles: Role[], request: Request) {
  const url = new URL(request.url);
  const page = numberParam(url, 'page', 1);
  const pageSize = numberParam(url, 'pageSize', 20);
  const start = (page - 1) * pageSize;
  return HttpResponse.json({
    data: roles.slice(start, start + pageSize),
    pagination: { page: page, pageSize: pageSize, total: roles.length },
  });
}

function findRole(roles: Role[], id: string): Role | undefined {
  for (const candidate of roles) {
    if (candidate.id === id) {
      return candidate;
    }
  }
  return undefined;
}

export function roleNotFound(id: string) {
  return serviceError(404, 'ROLE_NOT_FOUND', `No role with id ${id}.`);
}

// The service's reads over the given roles: the list in pages, and one role by id
export function servedRoles(roles: Role[]) {
  return [
    http.get('*/admin/v1/roles', ({ request }) => {
      return pageOf(roles, request);
    }),
    http.get('*/admin/v1/roles/:id', ({ params }) => {
      const found = findRole(roles, String(params.id));
      if (found === undefined) {
        return roleNotFound(String(params.id));
      }
      return HttpResponse.json({ data: found });
    }),
  ];
}

export const rolesHandlers = servedRoles(ROLES);

export function rolesForbiddenByGateway() {
  return http.get('*/admin/v1/roles', () => {
    return gatewayForbidden();
  });
}

// The given number of roles, ROLE_001 and on, for paging
export function manyRoles(count: number): Role[] {
  const roles: Role[] = [];
  for (let i = 1; i <= count; i++) {
    const number = String(i).padStart(3, '0');
    roles.push(role(`role-${number}`, `ROLE_${number}`, `Role ${number}`, false));
  }
  return roles;
}

// POST /roles: 201 with the new role; given a list, the role is also added to it
export function roleCreated(list?: Role[]) {
  return http.post('*/admin/v1/roles', async ({ request }) => {
    const body = (await request.json()) as CreateRoleRequest;
    const created: Role = {
      ...role(NEW_ROLE_ID, body.name, body.displayName, false),
      description: body.description ?? null,
    };
    if (list !== undefined) {
      list.push(created);
    }
    return HttpResponse.json({ data: created }, { status: 201 });
  });
}

export function roleNameTaken(name: string) {
  return http.post('*/admin/v1/roles', () => {
    return serviceError(409, 'DUPLICATE_ROLE_NAME', `A role named '${name}' already exists.`);
  });
}

export function roleNameUsedByPermissionSet() {
  return http.post('*/admin/v1/roles', () => {
    return serviceError(
      409,
      'DUPLICATE_ROLE_NAME',
      'This name is already used by an existing permission set in the gateway. Choose another name.',
    );
  });
}

// The role is saved, but the gateway sync after it failed
export function roleCreatedSyncFailed(id: string) {
  return http.post('*/admin/v1/roles', () => {
    return serviceError(
      502,
      'KEYCLOAK_SYNC_FAILED',
      `Role created. ${GATEWAY_DOWN} Retry with POST /admin/v1/roles/${id}/sync.`,
    );
  });
}

// PUT /roles/{id}: 200 with the role as changed
export function roleUpdated(original: Role) {
  return http.put('*/admin/v1/roles/:id', async ({ request }) => {
    const body = (await request.json()) as UpdateRoleRequest;
    const updated: Role = {
      ...original,
      displayName: body.displayName,
      description: body.description,
    };
    return HttpResponse.json({ data: updated });
  });
}

export function roleUpdateRefusedAsSystem(name: string) {
  return http.put('*/admin/v1/roles/:id', () => {
    return serviceError(
      409,
      'SYSTEM_ROLE_IMMUTABLE',
      `'${name}' is a system role and can't be changed or deleted.`,
    );
  });
}

export function roleDeleted() {
  return http.delete('*/admin/v1/roles/:id', () => {
    return new HttpResponse(null, { status: 204 });
  });
}

export function roleInUse(name: string) {
  return http.delete('*/admin/v1/roles/:id', () => {
    return serviceError(
      409,
      'ROLE_IN_USE',
      `'${name}' is still held by at least one user (active or not). Remove it from those users first. Nothing was deleted.`,
    );
  });
}

// The role is deleted, but the gateway sync after it failed
export function roleDeletedSyncFailed(name: string) {
  return http.delete('*/admin/v1/roles/:id', () => {
    return serviceError(
      502,
      'KEYCLOAK_SYNC_FAILED',
      `Role deleted. Keycloak still has realm role ${name} until the next successful sync of any role. No user in this service holds it.`,
    );
  });
}

export function roleSynced() {
  return http.post('*/admin/v1/roles/:id/sync', () => {
    return new HttpResponse(null, { status: 204 });
  });
}

export function roleSyncFailed(id: string) {
  return http.post('*/admin/v1/roles/:id/sync', () => {
    return serviceError(
      502,
      'KEYCLOAK_SYNC_FAILED',
      `Sync failed. ${GATEWAY_DOWN} Retry with POST /admin/v1/roles/${id}/sync.`,
    );
  });
}
