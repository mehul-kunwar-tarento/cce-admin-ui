# Architecture Overview

The admin console for CCE v2. A platform administrator uses it to create users, define roles,
choose each role's menus (the screens of `cce-insights-ui`) and API permissions, and assign
roles to users. It is a React single-page app; all data comes from `cce-admin-service`
through `gateway-service`.

## Table of Contents
1. [System Context](#1-system-context)
2. [Technology Stack](#2-technology-stack)
3. [Application Architecture](#3-application-architecture)
4. [Pages and Components](#4-pages-and-components)
5. [Data Flow](#5-data-flow)
6. [State](#6-state)
7. [Routing](#7-routing)
8. [Login](#8-login)
9. [Error Handling](#9-error-handling)

---

## 1. System Context

```
                 1. login (Authorization Code + PKCE)
 Browser ──────────────────────────────────────────────► Keycloak (:8180, realm cce)
   │                                                     client cce-admin-ui
   │ 2. /admin/v1/...  (Bearer token)
   ▼
 cce-admin-ui (:3002) ── proxy ──► gateway-service ──► cce-admin-service (:8085)
   locally: Vite dev server         locally :8095        └─► PostgreSQL, Keycloak Admin API
   on servers: Caddy                checks the token
                                    and the role's api_permissions
```

| Rule | Why |
|---|---|
| The browser talks only to Keycloak (to log in) and to its own address | Every API call is `/admin/v1/...` on the app's own address; a proxy forwards it. No CORS setup is needed anywhere |
| Every API call goes through the gateway, also locally | The gateway decides which role may call which URL. Going around it would hide the 403s a user really gets |
| The app never calls Keycloak's admin API, the database or the service directly | Creating users, giving roles and syncing permissions are requests to the service, which does the Keycloak and gateway work |
| The app's own sidebar is fixed (Users, Roles, Menus) | Anyone in the realm can log in; what they can do is decided by the gateway, and a screen they may not use shows a "no permission" note |

**Locally** the whole chain runs on one machine: Postgres (5434), Keycloak (8180) and Mailpit
(8025, catches emails) from the backend's docker compose, the service (8085), the gateway (8095)
and `npm run dev` (3002). See [developer-setup.md](developer-setup.md).

---

## 2. Technology Stack

| Concern | Choice |
|---|---|
| Core | React 18, TypeScript 5, Vite 6, React Router 7 |
| Server data | TanStack Query 5 (cache, refresh after saves; no optimistic updates) |
| Login | keycloak-js 26, Authorization Code + PKCE (S256) |
| HTTP | Own small wrapper over `fetch` in `src/api/client.ts` |
| UI | Tailwind CSS 4, Heroicons 2, date-fns 4, TanStack Table 8 |
| Forms | React Hook Form 7 + Zod 4 |
| Tests | Vitest 4 + Testing Library + MSW (a fake API) |
| Lint | ESLint 9 (React + TypeScript rules, no ternary operators) |
| Image | `node:24-alpine` build → `caddy:2-alpine` serves the files on 3002 |

### Why these versions
- **Node 24:** Node 20 has been end-of-life since April 2026; `cce-insights-ui` already uses 24.
- **Zod 4:** every Zod 3 version has a high-severity advisory (GHSA-mrhx-c7xc-m3w5), fixed only in 4.
- **Vitest 4:** Vitest 2 has two moderate advisories in its test runner, fixed in 4.1.11.

---

## 3. Application Architecture

```
pages/        one file per screen; uses hooks and components, never fetch
  │
components/   pieces of screen (layout, shared notices, forms, tables)
  │
hooks/        one TanStack Query hook per api function (reads and saves)
  │
api/          one module per resource; every call goes through client.ts
  │
client.ts     adds the token, unwraps the reply, turns every failure into ApiError
```

| Folder | Holds |
|---|---|
| `src/auth/` | `keycloak.ts`: login, token refresh, sign out |
| `src/api/` | `client.ts`, `types.ts`, and `me.ts`, `users.ts`, `roles.ts`, `roleMenus.ts`, `rolePermissions.ts`, `menus.ts` |
| `src/hooks/` | `useMe`; `useRoles.ts` (`useRoles`, `useAllRoles`, `useRole`, `useCreateRole`, `useUpdateRole`, `useDeleteRole`, `useSyncRole`); `useRoleMenus.ts` (`useRoleMenus`, `useSaveRoleMenus`); `useRolePermissions.ts` (`useRolePermissions`, `useSavePermissions`); `useMenuTree.ts` (`useMenuTree`, `useCreateMenu`, `useUpdateMenu`); `useUsers.ts` (`useUsers`, `useUser`, `useCreateUser`, `useUpdateUser`, `useChangeUserStatus`, `useChangeUserRoles`, `useResetPassword`); `savedSomething.ts` |
| `src/schemas/` | Zod rules for each form: `user.ts`, `role.ts`, `permission.ts`, `menu.ts`; `serverText.ts` (`trimLikeServer`: trims the way the server does) |
| `src/components/layout/` | `Sidebar`, `Header`, `Layout` |
| `src/components/shared/` | `QueryState`, `ForbiddenNotice`, `SyncFailedBanner`, `ErrorNotice`, `LoadingSpinner`, `Pagination`, `ConfirmDialog`, `UnsavedChangesGuard`, `FieldError`, `FormError`, `TextField` (label, box, hint, message); `formStyles.ts` (shared class names) |
| `src/components/users/`, `roles/`, `menus/` | The pieces of each area's screens |
| `src/pages/` | `UsersPage`, `NewUserPage`, `UserPage`, `RolesPage`, `RoleDetailPage`, `MenusPage`, `LoginFailed`, `MissingSetting`; `pageFromAddress.ts` (the page number in the address, for the lists) |
| `src/context/` | Shared React context, if a screen needs it |
| `src/config.ts` | The four settings, read when the app is built |
| `src/queryClient.ts` | The query cache and its settings (§6) |
| `src/start.tsx` | Start-up: settings, then login, then the app (§8); `main.tsx` only calls it |
| `src/test/` | `setup.ts` (the fake login and the MSW server for every test), `server.ts`, `handlers/` (one file per resource), `renderWithProviders.tsx`, `renderHookWithProviders.tsx`, `recordRequests.ts`, `screensUpdated.ts`, `menuPage.tsx` |

### Layer responsibilities
- **Pages** decide what to show. They never import from `api/` and never call `fetch`.
- **Hooks** know which api function to call, under which cache key, and which keys to refresh after a save.
- **api modules** know the URL, the method and the body shape of each endpoint.
- **client.ts** knows HTTP: headers, the reply envelope, error bodies.

---

## 4. Pages and Components

```
App
├── MissingSetting                   (shown instead of the app when a required setting is missing)
├── LoginFailed                      (shown instead of the app when Keycloak can't be reached)
└── Layout
    ├── Sidebar                      Users · Roles · Menus (fixed)
    ├── Header                       username · roles · Sign out
    └── <page>
        ├── UsersPage                UserFilters · UserRowNote · UsersTable (TanStack Table:
        │                              six columns, LastLogin; each row's UserRowActions; Pagination)
        ├── NewUserPage              create form (TextField) · RolePicker
        ├── UserPage                 header (UserStatusText, LastLogin) · ProfileBox · UserRolesBox
        │                              (RolePicker) · StatusBox · PasswordBox
        ├── RolesPage                CreateRoleForm · roles table · Pagination
        ├── RoleDetailPage           RoleDetailsForm · DeleteRoleBox · tabs:
        │                              Menus → RoleMenusTree
        │                              Permissions → RolePermissionsTab → PermissionsTable
        └── MenusPage                MenuNoteBox · MenuForm · MenuTree (each row's MenuRowActions)
```

Every page wraps its data in `QueryState`, which shows the spinner while loading, the right
notice for an error, or the content. Details per page: [pages-and-wireframes.md](pages-and-wireframes.md).

---

## 5. Data Flow

### 5.1 A request
```
page → hook → api module → client.ts
  → fetch /admin/v1/<path>  with Authorization: Bearer <token>, Accept: application/json
  → (proxy) → gateway: token valid? role allowed this method + path?
      no  → gateway's own 401 / 403 body
      yes → service: token valid? caller an ACTIVE local user? then the work
  ← reply
client.ts: {data} → data · {data, pagination} → page · 204 → done · any error → ApiError
hook: caches the data under its key
page: shows it (or the notice for the error)
```

### 5.2 A save
1. The button is disabled and shows its pending text ("Saving…"). Nothing on screen changes yet.
2. The server answers.
3. Success: the hook refreshes the cache keys the save affects (e.g. a role's menus, the users list), and the page shows the fresh data and a short success message.
4. Failure: the message shows next to what failed; what the user typed stays.

Writes can reach Keycloak and the gateway and fail halfway, so the screen always waits for the
server; it never shows a change before the server confirms it.

### 5.3 Full-set saves
A role's menus, a role's permissions and a user's roles are always sent as the **complete new
set**. The page compares the current selection with what it loaded only to enable or disable
Save; the request body is never a list of changes.

---

## 6. State

| What | Where |
|---|---|
| Data from the server | TanStack Query cache |
| What the user is typing | React Hook Form, per form |
| Filters and page of the Users list, page of the Roles list | The page address (`/users?status=ACTIVE&page=2`, `/roles?page=2`), so refresh and Back keep them |
| Ticked menus on the Menus tab | Component state (a `Set`), compared with what was loaded to turn Save on or off |
| Rows on the Permissions tab | React Hook Form (a list of rows), compared with what was loaded the way the server compares (trimmed, blank as none, a repeated method + pattern counted once, order ignored) to turn Save on or off |
| When the Permissions table starts again from the server | A counter in the tab that goes up after a save (200 or 502), once the rows have been read again. Any other read (e.g. when the network comes back) leaves the table and its unsaved edits alone |
| Each box on the User page | Its own React Hook Form, copied from the user once; its starting point moves only after its own save (`form.reset` with the server's answer), so another box's save or any other read leaves its edits alone |
| Which User-page boxes have unsaved edits | A list in the page, filled by each box after it draws (`useEffect`), for the page's one leave question |
| The menu form | React Hook Form, copied once from the menu (or a new NAV) when it opens; compared with that start, as the request it would send, to turn Save on or off. The page keeps which menu is open (a copy taken when Edit was clicked) and whether the form has unsaved edits, for its question |
| A note after deleting a role, or after creating a user | The router's navigation state, kept by the browser with that history entry |
| The token | keycloak-js, in memory |

### Query settings
- Data counts as fresh for 30 s; switching browser tabs does not reload it.
- A failed read is not retried when the error is a 4xx (a 403 or 404 won't change on retry). Any other failed read (no answer, 5xx) is retried once.
- Saves are never retried automatically.

### Query keys

`['me']`, the roles keys, `['role', id]`, `['role', id, 'menus']`, `['role', id, 'permissions']` and
`['menus']` and the users keys are built as listed.

| Key | Data | Refreshed after |
|---|---|---|
| `['me']` | the caller | — |
| `['users', filters]` | a users page (`filters` = the address's filters and page) | any user save that succeeded |
| `['user', id]` | one user | that user's saves that succeeded (a failed users save, even a 502, left the record as it was) |
| `['roles', page]`, `['roles', 'all']` | roles | role create, edit, delete |
| `['role', id]` | one role | its edit (refreshed alone: unsaved ticks on its tabs are kept) |
| `['role', id, 'menus']` | a role's menus | its menus save |
| `['role', id, 'permissions']` | a role's permissions | its permissions save, also after a 502 (the rows are saved) |
| `['menus']` | the catalog tree | menu add, edit, (de)activate |

---

## 7. Routing

| Path | Page |
|---|---|
| `/` | goes to `/users` |
| `/users` | Users list |
| `/users/new` | New user |
| `/users/:id` | User page |
| `/roles` | Roles list with create |
| `/roles/:id` | Role detail, Menus tab |
| `/roles/:id/permissions` | Role detail, Permissions tab |
| `/menus` | Menus catalog |
| any other address | goes to `/users` |

The app runs inside a data router (`createBrowserRouter`, with one catch-all route around
`App`'s routes), because only a data router lets a page stop a move before it happens.

Each tab has its own address, so refresh, Back and shared links open the right tab. Leaving a
tab or page with unsaved changes asks first (`UnsavedChangesGuard`: "You have unsaved changes on
<tab>. Leave without saving?" [Stay] [Leave]); it covers moves inside the app, not closing or
reloading the browser tab. The sidebar is the same for every user and does
not call `/me/menus` (that endpoint is for `cce-insights-ui`'s sidebar).

---

## 8. Login

- Before anything renders, keycloak-js sends the browser to Keycloak's own login page (realm `cce`, client `cce-admin-ui`, Authorization Code + PKCE with S256). The app never sees the password.
- Back from Keycloak, the app has a token and renders.
- Every 60 s the token is refreshed if it expires within 70 s; if the refresh fails, the user is sent to log in again.
- **Sign out** ends the Keycloak session and returns to the login page. Back can't show the app afterwards: when the browser shows a saved copy of a page (its back/forward cache), the app loads it again, so the login check runs.
- If Keycloak can't be reached, a "Login failed" page with Retry is shown; Retry loads the page again (a keycloak-js object can start only once). The app is never shown without a login, and there is no setting or token that skips it.
- If `VITE_KEYCLOAK_REALM` is missing, the app shows "Missing setting VITE_KEYCLOAK_REALM" and stops, before trying to log in.
- A 401 on any call sends the user to log in again (at most once a minute; see [api-integration.md §1](api-integration.md#a-401)).
- Start-up is in `src/start.tsx`: read the settings, log in, then render. `src/auth/keycloak.ts` holds `initAuth`, `getToken`, `getUsername`, `login` and `logout`.
- Open the app as `http://localhost:3002`, not `127.0.0.1:3002`: the `cce-admin-ui` client accepts only logins that return to `http://localhost:3002/*`.

---

## 9. Error Handling

Every failure becomes one `ApiError {status, code, message}` in `client.ts`; screens decide
what to show from `code`. Details: [api-integration.md §5](api-integration.md#5-error-codes-on-screen).

| Code | Shown as |
|---|---|
| `UNAUTHENTICATED` (401) | Nothing: the user is sent to log in again. A second 401 within 60 s shows the server's message instead |
| `FORBIDDEN` | An inline note on the screen that made the call: "You don't have permission to … Ask an administrator if you need access.", with the server's own words underneath in small grey text. Never a full-page error |
| `KEYCLOAK_SYNC_FAILED` (502) | The amber `SyncFailedBanner`: heading "Keycloak or gateway step failed", the server's message word for word (it says what was saved and what to do), and a Re-sync button where a re-sync helps |
| `EMAIL_IN_USE`, `USERNAME_IN_USE`, `DUPLICATE_ROLE_NAME`, `DUPLICATE_MENU_KEY` | Under the form field it belongs to |
| `VALIDATION_ERROR` and other 4xx | At the top of the form, the server's message |
| `NETWORK_ERROR` | "Could not reach the server. Is the gateway running?" |
| `INTERNAL_ERROR` | The server's message, which carries a reference id to give to the team |

Pages show a read's state through `QueryState`: the spinner, the notice for the error (by the
table above, `ErrorNotice` for any other code) inside the page, or the content.

The header copes with its own errors: if `/me` fails, it shows the username from the token and a
short note, and the rest of the app keeps working.
