# Deployment Guide

This app is run locally for now; this guide covers building and checking the image. Deploying it
to a server is not covered yet.

## 1. Build

Settings are baked into the built files, so each environment builds its own image with its own
values:

```bash
docker build -t cce-admin-ui:local \
  --build-arg VITE_KEYCLOAK_URL=http://localhost:8180 \
  --build-arg VITE_KEYCLOAK_REALM=cce \
  .
```

| Build argument | Default |
|---|---|
| `VITE_KEYCLOAK_URL` | `<site address>/auth` |
| `VITE_KEYCLOAK_REALM` | required |
| `VITE_KEYCLOAK_CLIENT_ID` | `cce-admin-ui` |
| `VITE_API_BASE_URL` | empty (same address; Caddy forwards to the gateway) |

`.dockerignore` keeps `.env` files, `node_modules`, `dist` and `.git` out of the build, so local
values never end up in an image.

## 2. Image

| Stage | Base | Does |
|---|---|---|
| build | `node:24-alpine` | `npm ci`, then `npm run build` |
| serve | `caddy:2-alpine` | serves `dist/` from `/srv` on port 3002 |

## 3. Run and verify

```bash
docker run -d --name cce-admin-ui-check -p 3002:3002 cce-admin-ui:local
curl -s localhost:3002 | grep '<title>'                        # <title>CCE Admin</title>
curl -s -o /dev/null -w '%{http_code}\n' localhost:3002/roles/x  # 200: app routes work on refresh
docker stop cce-admin-ui-check && docker rm cce-admin-ui-check
```

## 4. Caddy

| Path | Goes to |
|---|---|
| `/admin/v1/*` | `gateway-service:8090` (the gateway's address inside a server's network), which checks the token and the role's permissions |
| `/assets/*` | the built files, cached for a year (their names change with every build) |
| anything else | the file if it exists, otherwise `index.html`, so the app's own routes load on refresh |

Responses are compressed and carry `X-Frame-Options`, `X-Content-Type-Options` and
`Referrer-Policy` headers.

## 5. Not covered yet

- Deploying to a server (Kubernetes manifests, ingress, CI).
- Whether servers keep one image per environment or move to settings read at container start, as `cce-insights-ui` does.
