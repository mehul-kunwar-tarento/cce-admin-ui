# cce-admin-ui

The admin console for CCE v2: create users, define roles, choose each role's menus and API
permissions, and assign roles to users. React + TypeScript, talking to `cce-admin-service`
through `gateway-service`.

## Quick start

Needs the local backend stack (Postgres, Keycloak, Mailpit, `cce-admin-service`, `gateway-service`)
running first: see [docs/developer-setup.md](docs/developer-setup.md).

```bash
nvm use                          # Node 24
npm install
cp .env.example .env.local
npm run dev                      # http://localhost:3002
```

## Running the whole stack

The console reaches the API only through the gateway, so start everything in this order
(commands run in `cce-admin-service` unless noted; details in
[docs/developer-setup.md](docs/developer-setup.md) §2):

| # | Start | Check it is up |
|---|---|---|
| 1 | `docker compose up -d` (Postgres 5434, Keycloak 8180, Mailpit 8025) | `docker compose ps`: all three healthy |
| 2 | `SPRING_PROFILES_ACTIVE=local ./gradlew bootRun` (service, 8085) | `curl localhost:8085/admin/v1/health` → `{"status":"UP","db":"UP"}` |
| 3 | `./local/start-gateway.sh` (gateway, 8095) | `curl localhost:8095/actuator/health` → `{"status":"UP"}` |
| 4 | in this repo: `npm run dev` (3002) | open `http://localhost:3002`, log in |

To try the console as a second user while staying logged in as an admin, use a private
(Incognito) window: Keycloak keeps one login per browser profile. Open the set-password link
from Mailpit (`http://localhost:8025`) in that private window too.

## Scripts

| Script | Does |
|---|---|
| `npm run dev` | Dev server on 3002 |
| `npm run build` | Type check + production build |
| `npm run test` / `npm run test:ci` | Tests in watch mode / once |
| `npm run lint` | ESLint |

## Docs

- [Architecture overview](docs/architecture-overview.md)
- [API integration](docs/api-integration.md): client, types, endpoints, hooks, errors
- [Pages and wireframes](docs/pages-and-wireframes.md)
- [Developer setup](docs/developer-setup.md)
- [Deployment guide](docs/deployment-guide.md)

## License

Apache 2.0, see [LICENSE](LICENSE).
