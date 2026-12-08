# API Integration Reference

How the admin console talks to `cce-admin-service`. The service's own contract is in
`cce-admin-service/docs/api-reference.md`; this file says how the UI uses it. A frontend has no
database: the shapes in §2 are the UI's view of the data. The database itself is described in
`cce-admin-service/docs/data-dictionary.md`.

## Table of Contents
1. [The Client](#1-the-client)
2. [TypeScript Types](#2-typescript-types)
3. [Endpoints](#3-endpoints)
4. [Hooks](#4-hooks)
5. [Error Codes on Screen](#5-error-codes-on-screen)

---

## 1. The Client

`src/api/client.ts` is the only place that calls `fetch`.

| Item | Value |
|---|---|
| Base URL | `${VITE_API_BASE_URL}/admin/v1` (`VITE_API_BASE_URL` is empty, so the app's own address; a proxy forwards to the gateway) |
| Headers | `Authorization: Bearer <token from keycloak-js>`, `Accept: application/json`, and `Content-Type: application/json` when there is a body |
| Query parameters | Empty values are left out of the URL (an empty `facilityScope=` would match nobody) |
| Functions | `apiGet<T>(path, params?)`, `apiGetPage<T>(path, params?)`, `apiPost<T>(path, body?)`, `apiPut<T>(path, body)`, `apiPatch<T>(path, body)`, `apiDelete(path)`; class `ApiError` in the same file |

### What the client returns for each reply

| Reply | Result |
|---|---|
| 2xx with `{data}` | `data` |
| 2xx with `{data, pagination}` | `Page<T>`: `{items, page, pageSize, total}` |
| 204 No Content | nothing; the body is not read |
| Error with `{error: {code, message}}` (the service) | `ApiError(status, code, message)` |
| Error with `{error: "<word>", message, status}` (the gateway's 401 / 403) | `ApiError` with code `UNAUTHENTICATED` (401), `FORBIDDEN` (403), otherwise `HTTP_<status>`; the gateway's message kept |
| Error with a JSON body without an `error` key (the gateway's own exception handler, e.g. `{"message":"Invalid Authorization header","status":500}`) | `ApiError` with code `HTTP_<status>`, `message` from the body if present |
| A body that is not JSON, or no answer at all (e.g. the gateway is not running) | `ApiError` with code `NETWORK_ERROR`, message `Could not reach the server. Is the gateway running?` |

`NETWORK_ERROR` and `HTTP_<status>` exist only in the UI. A 502 is read as
`KEYCLOAK_SYNC_FAILED` only when the server's JSON says so. A 2xx reply whose body is not JSON is
also `NETWORK_ERROR` (something other than the service answered). A call with no answer has
status `0`.

### A 401

A 401 (`UNAUTHENTICATED`, from the service or the gateway) means the token is no longer accepted,
e.g. the Keycloak session ended elsewhere. The client sends the user to Keycloak to log in again
and the call never finishes, so the screen keeps its spinner until the browser leaves; no error
note is shown.

If a second 401 comes within 60 s of that, the server refuses even a fresh token (e.g. a wrong
audience setting). The client then stops sending the browser back and forth: the call fails with
`ApiError UNAUTHENTICATED` and the server's message, shown in the red error note. The time of the
last redirect is kept in the tab's `sessionStorage`.

---

## 2. TypeScript Types

Field names and types follow `api-reference.md`. Dates are ISO-8601 strings (UTC).

### 2.1 Shared

`Page` and `Me` are in `src/api/types.ts`; `ApiError` is in `src/api/client.ts`.

```ts
interface Page<T> {
  items: T[];
  page: number;       // starts at 1
  pageSize: number;   // default 20, max 100
  total: number;
}

class ApiError extends Error {
  status: number;
  code: string;       // e.g. ROLE_NOT_FOUND, FORBIDDEN, NETWORK_ERROR
  message: string;
}
```

### 2.2 Current user

```ts
interface Me {
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  roles: string[];            // role names, A→Z
  facilityScope: string | null;
}
```
The header shows `username` and `roles`; the name fields are not shown.

### 2.3 Users

```ts
type UserStatus = 'ACTIVE' | 'INACTIVE' | 'LOCKED';

interface UserRoleRef {
  id: string;
  name: string;
  displayName: string;
}

interface User {                 // GET /users items, GET /users/{id}, and the replies of PUT, PATCH status, PUT roles
  id: string;
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  roles: UserRoleRef[];          // A→Z by name
  facilityScope: string | null;
  lastLoginAt: string | null;    // null until the user reaches the service after a browser login
  createdAt: string;
}

interface UserFilters {          // what the Users list asks for; 20 a page, set in api/users.ts
  q?: string;
  status?: UserStatus;
  roleId?: string;
  facilityScope?: string;        // exact, case-sensitive
  page: number;
}

interface CreateUserRequest {
  username: string;
  email: string;
  firstName: string;
  lastName: string;
  facilityScope?: string;
  roleIds: string[];             // at least one; no password field
}

interface CreatedUser {          // the 201 reply: not a whole user
  id: string;
  username: string;
  email: string;
  status: UserStatus;            // always ACTIVE for a new user
  roles: UserRoleRef[];
}

interface UpdateUserRequest {    // the whole profile
  firstName: string;
  lastName: string;
  email: string;
  facilityScope: string | null;
}
```
Status change body: `{status: UserStatus}`. Roles body: `{roleIds: string[]}` (full set).

### 2.4 Roles

```ts
interface Role {
  id: string;
  name: string;                  // UPPER_SNAKE_CASE, never changes
  displayName: string;
  description: string | null;
  isSystem: boolean;
  createdAt: string;
  updatedAt: string;
}

interface CreateRoleRequest {
  name: string;
  displayName: string;
  description?: string;
}

interface UpdateRoleRequest {    // the whole editable part
  displayName: string;
  description: string | null;
}
```

### 2.5 Role → menus

```ts
interface RoleMenuItem {
  id: string;
  key: string;
  label: string;
  type: 'NAV' | 'DETAIL';
  parentId: string | null;
}

interface RoleMenusResult {      // PUT reply
  menus: RoleMenuItem[];
  warnings: string[];            // e.g. a DETAIL given without its NAV
}
```
`GET /roles/{id}/menus` returns `RoleMenuItem[]`. Save body: `{menuIds: string[]}` (full set).

### 2.6 Role → permissions

```ts
type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface Permission {
  id: number;                    // a number, not a UUID; changes on every save
  httpMethod: HttpMethod;
  uriPattern: string;            // Ant-style: * one path part, ** any number
  description: string | null;
  resourceCategory: string | null;
}

interface PermissionInput {      // one row in the save body
  httpMethod: HttpMethod;
  uriPattern: string;
  description: string | null;
  resourceCategory: string | null;
}
```
Save body: `{permissions: PermissionInput[]}` (full set). The app sends each row cleaned: pattern,
description and category trimmed, a blank description or category as `null`. The server cleans
the same way, so both sides agree on whether a list is "the same as now".

### 2.7 Menus

```ts
type MenuType = 'NAV' | 'DETAIL';

interface MenuItem {             // GET /menus node (the catalog, inactive included)
  id: string;
  key: string;
  label: string;
  path: string;
  icon: string | null;           // a Heroicon name
  type: MenuType;
  parentId: string | null;
  sortOrder: number;
  isActive: boolean;
  children: MenuItem[];          // a NAV's DETAIL menus; [] for a DETAIL
}

interface MenuRequest {          // POST, and PUT with the complete menu
  key: string;
  label: string;
  path: string;
  type: MenuType;
  parentId: string | null;
  icon: string | null;
  sortOrder: number;
  isActive: boolean;
}
```

---

## 3. Endpoints

All under `/admin/v1`. Every call can also give 401, 403, 500 and `NETWORK_ERROR`.

### 3.1 Current user
| Method | Path | Sends | Gets | Used by |
|---|---|---|---|---|
| GET | `/me` | — | `Me` | Header |

### 3.2 Users
| Method | Path | Sends | Gets | Used by |
|---|---|---|---|---|
| GET | `/users` | `UserFilters` as query | `Page<User>` | Users list |
| POST | `/users` | `CreateUserRequest` | `CreatedUser` (201) | New user |
| GET | `/users/{id}` | — | `User` | User page |
| PUT | `/users/{id}` | `UpdateUserRequest` | `User` | User page, Profile box |
| PATCH | `/users/{id}/status` | `{status}` | `User` | Users list row button, Status box |
| PUT | `/users/{id}/roles` | `{roleIds}` | `User` | Roles box |
| POST | `/users/{id}/reset-password` | — | 204 | Users list row button, Password box |

### 3.3 Roles
| Method | Path | Sends | Gets | Used by |
|---|---|---|---|---|
| GET | `/roles` | `page`, `pageSize` | `Page<Role>` | Roles list; all pages read in a loop for role pickers and the role filter |
| POST | `/roles` | `CreateRoleRequest` | `Role` (201) | Roles list, create form |
| GET | `/roles/{id}` | — | `Role` | Role detail |
| PUT | `/roles/{id}` | `UpdateRoleRequest` | `Role` | Role detail, Details box |
| DELETE | `/roles/{id}` | — | 204 | Role detail, Delete box |
| GET | `/roles/{id}/menus` | — | `RoleMenuItem[]` | Menus tab |
| PUT | `/roles/{id}/menus` | `{menuIds}` | `RoleMenusResult` | Menus tab |
| GET | `/roles/{id}/permissions` | — | `Permission[]` | Permissions tab |
| PUT | `/roles/{id}/permissions` | `{permissions}` | `Permission[]` | Permissions tab |
| POST | `/roles/{id}/sync` | — | 204 | Permissions tab, create-role banner |

### 3.4 Menus
| Method | Path | Sends | Gets | Used by |
|---|---|---|---|---|
| GET | `/menus` | — | `MenuItem[]` (tree) | Menus catalog, Menus tab |
| POST | `/menus` | `MenuRequest` | `MenuItem` (201) | Menus catalog |
| PUT | `/menus/{id}` | `MenuRequest` (complete) | `MenuItem` | Menus catalog: edit, deactivate, activate |

### 3.5 Not used by this app
| Endpoint | Why |
|---|---|
| `GET /me/menus` | For `cce-insights-ui`'s sidebar; this app's sidebar is fixed |
| `DELETE /menus/{id}` | The catalog offers deactivate instead; delete removes every role's link for good |
| `GET /health` | No screen needs it |

---

## 4. Hooks

One hook per api function. Pages use only hooks. Built as listed: `useMe` (`src/hooks/useMe.ts`),
the role hooks (`useRoles.ts`), `useRoleMenus` and `useSaveRoleMenus` (`useRoleMenus.ts`),
`useRolePermissions` and `useSavePermissions` (`useRolePermissions.ts`), `useMenuTree`
(`useMenuTree.ts`, with `useCreateMenu` and `useUpdateMenu`) and the users hooks (`useUsers.ts`).

| Hook | Calls | Cache key | After success refreshes |
|---|---|---|---|
| `useMe` | GET `/me` | `['me']` | — |
| `useUsers(filters)` | GET `/users`, 20 a page | `['users', filters]` (the shown page stays while the next one loads) | — |
| `useUser(id)` | GET `/users/{id}` | `['user', id]` | — |
| `useCreateUser` | POST `/users` | — | `['users']`, only after a success |
| `useUpdateUser` | PUT `/users/{id}` | — | `['user', id]`, `['users']`, only after a success |
| `useChangeUserStatus` | PATCH `/users/{id}/status` | — | `['user', id]`, `['users']`, only after a success |
| `useChangeUserRoles` | PUT `/users/{id}/roles` | — | `['user', id]`, `['users']`, only after a success |
| `useResetPassword` | POST `/users/{id}/reset-password` | — | — (changes no user field) |
| `useRoles(page)` | GET `/roles`, 20 a page | `['roles', page]` (the shown page stays while the next one loads) | — |
| `useAllRoles(enabled?)` | GET `/roles`, pages of 100 until `total` | `['roles', 'all']` | — |
| `useRole(id)` | GET `/roles/{id}` | `['role', id]` | — |
| `useCreateRole` | POST `/roles` | — | `['roles']`, also after a 502 |
| `useUpdateRole` | PUT `/roles/{id}` | — | `['role', id]` only (not its menus or permissions, whose keys start the same way), `['roles']` |
| `useDeleteRole` | DELETE `/roles/{id}` | — | `['roles']`, also after a 502 |
| `useSyncRole` | POST `/roles/{id}/sync` | — | — |
| `useRoleMenus(id)` | GET `/roles/{id}/menus` | `['role', id, 'menus']` | — |
| `useSaveRoleMenus` | PUT `/roles/{id}/menus` | — | `['role', id, 'menus']` |
| `useRolePermissions(id)` | GET `/roles/{id}/permissions` | `['role', id, 'permissions']` | — |
| `useSavePermissions` | PUT `/roles/{id}/permissions` | — | `['role', id, 'permissions']`, also after a 502 |
| `useMenuTree` | GET `/menus` | `['menus']` | — |
| `useCreateMenu` | POST `/menus` | — | `['menus']`, only after a success (a role's menus keep their ids, and the Menus tab takes labels from the tree) |
| `useUpdateMenu` | PUT `/menus/{id}` | — | `['menus']`, only after a success |

A 502 after a save that did save something (role created, permissions saved, role deleted) also
refreshes, because the change is in the database (`src/hooks/savedSomething.ts`). A users save
is different: when it fails, even with a 502, the user record is as it was (nothing created, not
changed, or only Keycloak changed), so the users hooks refresh only after a success and
`savedSomething` is not used for them. A save's hook waits for these refreshes, so its button
stays pending until the fresh data is on screen.

Saves take their ids when called, not when the hook is created, e.g.
`useUpdateRole().mutate({ id, changes })`, `useDeleteRole().mutate(roleId)`,
`useSyncRole().mutate(roleId)`, `useSaveRoleMenus().mutate({ roleId, menuIds })`,
`useSavePermissions().mutate({ roleId, permissions })`, `useUpdateUser().mutate({ id, profile })`,
`useChangeUserStatus().mutate({ id, status })`, `useChangeUserRoles().mutate({ id, roleIds })`,
`useResetPassword().mutate(userId)`, `useCreateMenu().mutate(request)`,
`useUpdateMenu().mutate({ id, menu })`. Screens that
need the answer before moving on use `mutateAsync` and `try` / `catch`.

---

## 5. Error Codes on Screen

| HTTP | Code | Where it shows |
|---|---|---|
| 400 | `VALIDATION_ERROR` | Top of the form, server's message (the browser checks simple rules first, so this is mostly server-only rules) |
| 401 | `UNAUTHENTICATED` | The session is no longer valid: the user is sent to log in again, no note (§1, "A 401"). A second 401 within 60 s shows the server's message at the top instead |
| 403 | `FORBIDDEN` | Inline note on the screen that made the call. The gateway's 403 (role not allowed) and the service's 403 (account not set up or not active) both show it, with the server's message |
| 404 | `USER_NOT_FOUND`, `ROLE_NOT_FOUND` | "No user / role with id …" and a link back to the list |
| 404 | `MENU_NOT_FOUND` | The server's message at the top of the menu form, or above the tree after Deactivate / Activate (there is no page per menu) |
| 409 | `EMAIL_IN_USE`, `USERNAME_IN_USE`, `DUPLICATE_ROLE_NAME`, `DUPLICATE_MENU_KEY` | Under the field |
| 409 | `ROLE_IN_USE`, `SYSTEM_ROLE_IMMUTABLE` | In the box that made the call |
| 500 | `INTERNAL_ERROR` | Top of the form or page; the message carries a reference id |
| 502 | `KEYCLOAK_SYNC_FAILED` | `SyncFailedBanner`, the server's message word for word |
| — | `NETWORK_ERROR`, `HTTP_<status>` | Top of the form or page |

### What a 502 means, by where it comes from

| Call | Saved? | Banner button |
|---|---|---|
| Create role | Yes, the role exists; the sync failed | Re-sync (the 502 carries no id, so the new role is found by its name among all roles) |
| Save permissions | Yes; the sync failed | Re-sync |
| Re-sync | Nothing to save; the sync failed again | Re-sync |
| Delete role | Yes, deleted; Keycloak cleans up on the next good sync | — |
| Create user | No (or an orphan Keycloak account an operator must remove; the message says which) | — |
| Profile, status, roles | No, or only partly; the message says which | — |
| Reset password | No email sent | — |
