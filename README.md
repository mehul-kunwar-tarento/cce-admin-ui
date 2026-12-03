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
