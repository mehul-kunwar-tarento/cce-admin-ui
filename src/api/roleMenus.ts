import { apiGet, apiPut } from './client';
import { rolePath } from './roles';
import type { RoleMenuItem, RoleMenusResult } from './types';

export function getRoleMenus(roleId: string): Promise<RoleMenuItem[]> {
  return apiGet<RoleMenuItem[]>(`${rolePath(roleId)}/menus`);
}

// Sends the complete new set; the server works out what was added and removed
export function saveRoleMenus(roleId: string, menuIds: string[]): Promise<RoleMenusResult> {
  return apiPut<RoleMenusResult>(`${rolePath(roleId)}/menus`, { menuIds: menuIds });
}
