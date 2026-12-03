import { apiDelete, apiGet, apiGetPage, apiPost, apiPut } from './client';
import type { CreateRoleRequest, Page, Role, UpdateRoleRequest } from './types';

const LIST_PAGE_SIZE = 20;
const ALL_ROLES_PAGE_SIZE = 100; // the most the server gives in one page

export function rolePath(id: string): string {
  return `/roles/${encodeURIComponent(id)}`;
}

export function getRoles(page: number): Promise<Page<Role>> {
  return apiGetPage<Role>('/roles', { page: page, pageSize: LIST_PAGE_SIZE });
}

// Every role, A→Z, for pickers: reads pages of 100 until it has them all
export async function getAllRoles(): Promise<Role[]> {
  const first = await apiGetPage<Role>('/roles', { page: 1, pageSize: ALL_ROLES_PAGE_SIZE });
  const roles: Role[] = [];
  roles.push(...first.items);

  const pageCount = Math.ceil(first.total / ALL_ROLES_PAGE_SIZE);
  for (let page = 2; page <= pageCount; page++) {
    const next = await apiGetPage<Role>('/roles', { page: page, pageSize: ALL_ROLES_PAGE_SIZE });
    roles.push(...next.items);
  }
  return roles;
}

export function getRole(id: string): Promise<Role> {
  return apiGet<Role>(rolePath(id));
}

export function createRole(request: CreateRoleRequest): Promise<Role> {
  return apiPost<Role>('/roles', request);
}

export function updateRole(id: string, changes: UpdateRoleRequest): Promise<Role> {
  return apiPut<Role>(rolePath(id), changes);
}

export function deleteRole(id: string): Promise<void> {
  return apiDelete(rolePath(id));
}

// Runs the gateway sync again; the gateway reloads every role's rules
export function syncRole(id: string): Promise<void> {
  return apiPost<void>(`${rolePath(id)}/sync`);
}
