import { HttpResponse } from 'msw';

// What the service accepts as an id in a path; anything else is a 400, not a 404
export const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// The admin service's error body: {"error":{"code":…,"message":…}}
export function serviceError(status: number, code: string, message: string) {
  return HttpResponse.json({ error: { code: code, message: message } }, { status: status });
}

// The gateway's answer when the caller's role has no row for this method and path
export function gatewayForbidden() {
  return HttpResponse.json(
    { error: 'Forbidden', message: 'Access denied: Insufficient permissions', status: 403 },
    { status: 403 },
  );
}

// The cause the service names when the local gateway is down
export const GATEWAY_DOWN = 'Gateway not reachable at http://localhost:8095.';
