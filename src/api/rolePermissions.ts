import { apiGet, apiPut } from './client';
import { rolePath } from './roles';
import type { Permission, PermissionInput } from './types';

// The role's rows, in the order they were saved
export function getRolePermissions(roleId: string): Promise<Permission[]> {
  return apiGet<Permission[]>(`${rolePath(roleId)}/permissions`);
}

// Sends the complete new list; the server saves it, then asks the gateway to reload its rules
export function saveRolePermissions(
  roleId: string,
  permissions: PermissionInput[],
): Promise<Permission[]> {
  return apiPut<Permission[]>(`${rolePath(roleId)}/permissions`, { permissions: permissions });
}
