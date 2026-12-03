// One page of a list, as the client returns it
export interface Page<T> {
  items: T[];
  page: number; // starts at 1
  pageSize: number;
  total: number;
}

// The logged-in user, from GET /me
export interface Me {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[]; // role names, A→Z
  facilityScope: string | null;
}

// A role, from GET /roles and GET /roles/{id}
export interface Role {
  id: string;
  name: string; // capitals, never changes
  displayName: string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRoleRequest {
  name: string;
  displayName: string;
  description?: string;
}

// The whole editable part; a null description clears it
export interface UpdateRoleRequest {
  displayName: string;
  description: string | null;
}

export type MenuType = 'NAV' | 'DETAIL';

// One of a role's menus, from GET /roles/{id}/menus
export interface RoleMenuItem {
  id: string;
  key: string;
  label: string;
  type: MenuType;
  parentId: string | null;
}

// The answer to saving a role's menus
export interface RoleMenusResult {
  menus: RoleMenuItem[];
  warnings: string[]; // e.g. a DETAIL given without its NAV
}

// A node of the menu catalog from GET /menus, inactive menus included
export interface MenuItem {
  id: string;
  key: string;
  label: string;
  path: string;
  icon: string | null;
  type: MenuType;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  children: MenuItem[]; // a NAV's DETAIL menus; [] for a DETAIL
}

// The five methods a permission row can allow
export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

// One of a role's API permission rows, from GET /roles/{id}/permissions
export interface Permission {
  id: number; // a number, not a UUID; every save gives the rows new ids
  httpMethod: HttpMethod;
  uriPattern: string; // * matches one part of a path, ** any number of parts
  description: string | null;
  resourceCategory: string | null;
}

// One row as a save sends it
export interface PermissionInput {
  httpMethod: HttpMethod;
  uriPattern: string;
  description: string | null;
  resourceCategory: string | null;
}
