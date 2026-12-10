# Developer Setup & Configuration

## 1. Prerequisites

| Tool | Version |
|---|---|
| Node.js | 24 (`.nvmrc`; `nvm use` picks it) |
| npm | 10 or newer |
| Docker + Docker Compose | for the backend stack and the image |
| `cce-admin-service` | cloned next to this repo |
| `gateway-service` | cloned next to `cce-admin-service` (its `local/start-gateway.sh` expects `../gateway-service`) |

## 2. Start the whole local stack

The app always goes through the gateway, so everything below must be running. Order matters.

| Step | Where | Command | Check |
|---|---|---|---|
| 1 | `cce-admin-service` | `docker compose up -d` (Postgres 5434, Keycloak 8180, Mailpit 8025) | `docker compose ps` all healthy |
| 2 | `cce-admin-service` | `./local/create-superadmin.sh` (first time, or after a reset) | — |
| 3 | `cce-admin-service` | `SPRING_PROFILES_ACTIVE=local ./gradlew bootRun` | `curl localhost:8085/admin/v1/health` → `UP` |
| 4 | `cce-admin-service` | `./local/start-gateway.sh` (gateway on 8095) | the script waits until it answers |
| 5 | this repo | `npm run dev` | open `http://localhost:3002` |

**Keycloak client and mail, once:** the realm file contains the browser client `cce-admin-ui` and
the mail settings for Mailpit, but Keycloak reads that file only when the realm is new. On a
Keycloak that was already running, run the commands in `cce-admin-service`'s README ("Local
environment"), i.e. `./local/setup-admin-ui.sh`, once.

**Emails** (password reset) never leave the machine: open `http://localhost:8025` to read them.

## 3. Settings

```bash
cp .env.example .env.local      # .env.local is never committed
```

| Setting | Default | Local value |
|---|---|---|
| `VITE_KEYCLOAK_URL` | `<this site's address>/auth` | `http://localhost:8180` |
| `VITE_KEYCLOAK_REALM` | required | `cce` |
| `VITE_KEYCLOAK_CLIENT_ID` | `cce-admin-ui` | (default) |
| `VITE_API_BASE_URL` | empty | (empty: the Vite proxy) |

Settings are read when the app is built or the dev server starts; restart `npm run dev` after a
change. Open the app as `http://localhost:3002` (not `127.0.0.1:3002`): Keycloak accepts logins
that return only there.

The dev server forwards `/admin/v1/*` to the gateway on `http://localhost:8095` (`vite.config.ts`).

## 4. npm Scripts

| Script | Does |
|---|---|
| `npm run dev` | Dev server on 3002 with live reload; stops if 3002 is taken |
| `npm run build` | Type check (`tsc -b`), then the production files in `dist/` |
| `npm run preview` | Serves `dist/` to look at the built app |
| `npm run test` | Tests in watch mode while coding |
| `npm run test:ci` | All tests once (for PRs) |
| `npm run lint` | ESLint |

## 5. Project Structure

```
cce-admin-ui/
├── docs/                 these documents
├── src/
│   ├── api/              client.ts, types.ts, one module per resource
│   ├── auth/             keycloak.ts
│   ├── components/       layout/, shared/, users/, roles/, menus/
│   ├── context/
│   ├── hooks/            one hook per api function
│   ├── pages/            one file per screen
│   ├── schemas/          Zod rules per form
│   ├── test/             setup.ts, server.ts, handlers/, render and request helpers
│   ├── config.ts         the settings
│   ├── queryClient.ts    the query cache settings
│   ├── start.tsx         settings, then login, then the app
│   ├── App.tsx           routes
│   └── main.tsx          calls start()
├── Caddyfile, Dockerfile, .dockerignore
├── eslint.config.js, vite.config.ts, vitest.config.ts, tsconfig*.json
└── .env.example
```
`components/users/`, `roles/` and `menus/` hold the pieces of each area's screens; `schemas/` one rule file per area.

## 6. Testing

| Tool | Role |
|---|---|
| Vitest | runs the tests (`*.test.ts`, `*.test.tsx` next to the code) |
| jsdom | a browser inside Node, so components render without Chrome |
| Testing Library | finds things the way a person does (a label, a button's name) and types and clicks with `user-event` |
| MSW | a fake API: answers `/admin/v1/...` calls with the shapes and messages from the service's API reference, including errors such as 403 and 502. MSW 2 (MSW 3 needs TypeScript 5.9 or newer and does not fit Vitest 4) |

Tests replace the Keycloak login with a fixed test token inside the test setup only; the app
itself has no such path.

| File | Does |
|---|---|
| `src/test/setup.ts` | Fakes `src/auth/keycloak.ts` for every test (token `test-token`, username `superadmin`, `login` and `logout` as mocks); starts MSW and fails any call a test did not plan for; resets answers, mocks and `sessionStorage` after each test |
| `src/test/server.ts` | The MSW server. By default it answers the reads (`/me` as superadmin, the roles, a role's menus and permissions, the menu tree, the users); saves are answered only when a test sets them up |
| `src/test/handlers/<resource>.ts` | Answers per resource, written from the service's API reference, plus helpers for other answers (e.g. `meForbiddenByGateway()`, `roleNameTaken(name)`, `roleCreatedSyncFailed(id)`, `savingRoleMenus(roleId, start)`, `savingUsers(start)`, `resetFailed()`, `savingMenus(start)` with the real 12 seed menus in `SEED_MENUS`, `menusForbiddenByGateway()`) |
| `src/test/renderWithProviders.tsx` | Draws a component inside the query cache (app settings, retries at once) and a data router (`createMemoryRouter`) at a given address (a path, or `{ pathname, state }` to arrive with navigation state); returns the router and the query cache. Its one route matches every address, so a page that reads an id from the address (e.g. `/users/:id`) is drawn as `<App />` to get the real routes |
| `src/test/renderHookWithProviders.tsx` | Runs a hook on its own inside the same query cache, for hook tests |
| `src/test/recordRequests.ts` | Notes every request to a path (address and body) and lets the next handler answer, so a test can check what was sent, or that nothing was |
| `src/test/menuPage.tsx` | Opens the Menus catalog over menus whose saves really happen (`openMenus`), and finds a row or a cell of the tree by the menu's label |
| `src/test/screensUpdated.ts` | Waits a moment for the query cache to tell the screen about new data (it does so on a timer). A test that checks "nothing changed" after a read waits for it inside `act`, or it passes without having seen the new data |

A test changes an answer with `server.use(...)`; `keycloak.test.ts` tests the real login module
with `vi.unmock`. MSW tries the newest handlers first, so a `recordRequests` handler must be in
the same `server.use(...)` call as, and before, the handler that answers.

Times are shown in the browser's time zone, so `vitest.config.ts` runs every test in UTC
(`env: { TZ: 'UTC' }`); a test may switch `process.env.TZ` to check another zone.

Each screen has at least a happy-path test and one error-code test, and forms are tested by
typing and submitting.

## 7. Lint

ESLint 9 with Vite's React + TypeScript rules, plus `no-ternary`: write an `if` block (or an early
`return` in a component) instead of `a ? b : c`.

One rule is switched off on one line, with its reason: `react-hooks/incompatible-library` on
`useReactTable` (`UsersTable.tsx`). It warns that the React Compiler can't safely remember TanStack
Table's results; this app doesn't use the React Compiler.

## 8. Troubleshooting

| Symptom | Cause |
|---|---|
| "Could not reach the server. Is the gateway running?" | The gateway on 8095 is not running (step 4) |
| Keycloak says "Invalid parameter: redirect_uri" | The app was opened as `127.0.0.1:3002` (use `localhost:3002`), or the `cce-admin-ui` client is missing in Keycloak (see "Keycloak client and mail, once") |
| `npm run dev`: "Port 3002 is already in use" | Another process holds 3002 |
| Creating a role or saving permissions shows "Gateway not reachable" | The service's `GATEWAY_BASE_URL` does not point at the running gateway |
| Reset password shows a 502 | Mailpit is not running, or Keycloak's mail settings were not added |
| Keycloak says "Restart login cookie not found" | Two Keycloak login pages were open in the same window, or the login form was left open too long. Close that window's tabs and log in from one fresh tab |
| The set-password link from Mailpit says "You are already authenticated as different user" | The window is logged in as someone else (e.g. the admin). Open the link in a private window |
