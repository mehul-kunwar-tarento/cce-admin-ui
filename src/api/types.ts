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

// The body of POST /menus, and of PUT /menus/{id}, which always sends the complete menu
export interface MenuRequest {
  key: string; // can never change after the menu is created
  label: string;
  path: string;
  type: MenuType;
  parentId: string | null; // the NAV a DETAIL sits under; null for a NAV
  icon: string | null; // a Heroicon name
  sortOrder: number;
  isActive: boolean;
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

export type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';

// A role as a user carries it
export interface UserRoleRef {
  id: string;
  name: string;
  displayName: string;
}

// A user, from GET /users and GET /users/{id}, and the answer to each user save
export interface User {
  id: string;
  username: string; // lowercase, never changes
  email: string; // lowercase
  firstName: string;
  lastName: string;
  status: UserStatus;
  roles: UserRoleRef[]; // A→Z by name
  facilityScope: string | null;
  lastLoginAt: string | null; // null until the user reaches the service after a browser login
  createdAt: string;
}

// The Users list's filters and page; a missing or empty filter is not sent
export interface UserFilters {
  q?: string;
  status?: UserStatus;
  roleId?: string;
  facilityScope?: string; // exact, case-sensitive
  page: number;
}

export interface CreateUserRequest {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  facilityScope?: string;
  roleIds: string[]; // at least one; there is no password
}

// The answer to a create: not a whole user
export interface CreatedUser {
  id: string;
  username: string;
  email: string;
  status: UserStatus;
  roles: UserRoleRef[];
}

// The whole profile; a null facility scope clears it
export interface UpdateUserRequest {
  firstName: string;
  lastName: string;
  email: string;
  facilityScope: string | null;
}
