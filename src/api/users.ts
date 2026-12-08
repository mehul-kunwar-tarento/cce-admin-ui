import { apiGet, apiGetPage, apiPatch, apiPost, apiPut } from './client';
import type {
  CreatedUser,
  CreateUserRequest,
  Page,
  UpdateUserRequest,
  User,
  UserFilters,
  UserStatus,
} from './types';

const LIST_PAGE_SIZE = 20;

function userPath(id: string): string {
  return `/users/${encodeURIComponent(id)}`;
}

// The client leaves out filters that are missing or empty
export function getUsers(filters: UserFilters): Promise<Page<User>> {
  return apiGetPage<User>('/users', {
    page: filters.page,
    pageSize: LIST_PAGE_SIZE,
    q: filters.q,
    status: filters.status,
    roleId: filters.roleId,
    facilityScope: filters.facilityScope,
  });
}

export function getUser(id: string): Promise<User> {
  return apiGet<User>(userPath(id));
}

// One call: the Keycloak account, its roles and the user record
export function createUser(request: CreateUserRequest): Promise<CreatedUser> {
  return apiPost<CreatedUser>('/users', request);
}

export function updateUser(id: string, profile: UpdateUserRequest): Promise<User> {
  return apiPut<User>(userPath(id), profile);
}

export function changeUserStatus(id: string, status: UserStatus): Promise<User> {
  return apiPatch<User>(`${userPath(id)}/status`, { status: status });
}

// Sends the complete new set of roles
export function changeUserRoles(id: string, roleIds: string[]): Promise<User> {
  return apiPut<User>(`${userPath(id)}/roles`, { roleIds: roleIds });
}

// Keycloak emails the user a link to set a password; no password passes through here
export function resetPassword(id: string): Promise<void> {
  return apiPost<void>(`${userPath(id)}/reset-password`);
}
