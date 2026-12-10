import { http, HttpResponse } from 'msw';
import type { Me } from '../../api/types';

export const SUPERADMIN: Me = {
  id: '0b6f9a52-3c1e-4d7a-9f0e-2a4c8e1d5b73',
  username: 'superadmin',
  email: 'superadmin@cce.local',
  firstName: 'Super',
  lastName: 'Admin',
  roles: ['SUPER_ADMIN'],
  facilityScope: null,
};

// The admin service's answer for the logged-in super admin
export const meHandlers = [
  http.get('*/admin/v1/me', () => {
    return HttpResponse.json({ data: SUPERADMIN });
  }),
];

// The gateway's answer when the caller's role has no GET row for /admin/v1/me
export function meForbiddenByGateway() {
  return http.get('*/admin/v1/me', () => {
    return HttpResponse.json(
      { error: 'Forbidden', message: 'Access denied: Insufficient permissions', status: 403 },
      { status: 403 },
    );
  });
}

// The admin service's answer when the caller's account is INACTIVE or LOCKED (the gateway let the call through)
export function meNotActive() {
  return http.get('*/admin/v1/me', () => {
    return HttpResponse.json(
      {
        error: {
          code: 'FORBIDDEN',
          message: 'Your account is not active. Ask an administrator to activate it.',
        },
      },
      { status: 403 },
    );
  });
}

// No answer at all, as when the gateway is not running
export function meNetworkError() {
  return http.get('*/admin/v1/me', () => {
    return HttpResponse.error();
  });
}
