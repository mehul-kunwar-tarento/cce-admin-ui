import { HttpResponse } from 'msw';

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
