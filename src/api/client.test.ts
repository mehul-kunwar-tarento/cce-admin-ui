import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { server } from '../test/server';
import { ApiError, apiDelete, apiGet, apiGetPage, apiPost, apiPut } from './client';

// The login is faked: a fixed test token, and a login() we can watch
const auth = vi.hoisted(() => {
  return { login: vi.fn() };
});

vi.mock('../auth/keycloak', () => {
  return {
    getToken: () => 'test-token',
    login: auth.login,
  };
});

const GATEWAY_FORBIDDEN = {
  error: 'Forbidden',
  message: 'Access denied: Insufficient permissions',
  status: 403,
};
const GATEWAY_UNAUTHORIZED = {
  error: 'Unauthorized',
  message: 'Invalid or expired token',
  status: 401,
};
const SERVICE_UNAUTHENTICATED = {
  error: { code: 'UNAUTHENTICATED', message: 'Missing or invalid token.' },
};

// Runs the call and returns the ApiError it fails with
async function errorOf(call: Promise<unknown>): Promise<ApiError> {
  try {
    await call;
  } catch (error) {
    if (error instanceof ApiError) {
      return error;
    }
    throw error;
  }
  throw new Error('The call did not fail');
}

// True when the call finishes (either way) within a short wait
async function finishesSoon(call: Promise<unknown>): Promise<boolean> {
  const finished = call.then(
    () => true,
    () => true,
  );
  const timeout = new Promise<boolean>((resolve) => {
    setTimeout(() => resolve(false), 50);
  });
  return Promise.race([finished, timeout]);
}

beforeEach(() => {
  auth.login.mockReset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('requests', () => {
  test('sends bearer and accept', async () => {
    let seen: Request | undefined;
    server.use(
      http.get('/admin/v1/me', ({ request }) => {
        seen = request;
        return HttpResponse.json({ data: {} });
      }),
    );

    await apiGet('/me');

    expect(seen).toBeDefined();
    expect(seen!.headers.get('Authorization')).toBe('Bearer test-token');
    expect(seen!.headers.get('Accept')).toBe('application/json');
    expect(seen!.headers.get('Content-Type')).toBeNull();
  });

  test('sends a JSON body', async () => {
    let contentType: string | null = null;
    let body: unknown;
    server.use(
      http.post('/admin/v1/roles', async ({ request }) => {
        contentType = request.headers.get('Content-Type');
        body = await request.json();
        return HttpResponse.json({ data: { id: 'r-1' } }, { status: 201 });
      }),
    );

    const created = await apiPost<{ id: string }>('/roles', { name: 'NURSE' });

    expect(contentType).toBe('application/json');
    expect(body).toEqual({ name: 'NURSE' });
    expect(created).toEqual({ id: 'r-1' });
  });

  test('empty query values left out', async () => {
    let query = '';
    server.use(
      http.get('/admin/v1/users', ({ request }) => {
        query = new URL(request.url).search;
        return HttpResponse.json({ data: [], pagination: { page: 2, pageSize: 20, total: 0 } });
      }),
    );

    await apiGetPage('/users', { q: 'ali', facilityScope: '', roleId: undefined, page: 2 });

    expect(query).toBe('?q=ali&page=2');
  });
});

describe('success replies', () => {
  test('unwraps data', async () => {
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.json({ data: { username: 'superadmin', roles: ['SUPER_ADMIN'] } });
      }),
    );

    const me = await apiGet('/me');

    expect(me).toEqual({ username: 'superadmin', roles: ['SUPER_ADMIN'] });
  });

  test('returns page with pagination', async () => {
    server.use(
      http.get('/admin/v1/roles', () => {
        return HttpResponse.json({
          data: [{ name: 'DOCTOR' }, { name: 'NURSE' }],
          pagination: { page: 1, pageSize: 20, total: 57 },
        });
      }),
    );

    const page = await apiGetPage('/roles');

    expect(page).toEqual({
      items: [{ name: 'DOCTOR' }, { name: 'NURSE' }],
      page: 1,
      pageSize: 20,
      total: 57,
    });
  });

  test('204 gives nothing', async () => {
    server.use(
      http.post('/admin/v1/roles/r-1/sync', () => {
        return new HttpResponse(null, { status: 204 });
      }),
      http.delete('/admin/v1/roles/r-1', () => {
        return new HttpResponse(null, { status: 204 });
      }),
    );

    await expect(apiPost<void>('/roles/r-1/sync')).resolves.toBeUndefined();
    await expect(apiDelete('/roles/r-1')).resolves.toBeUndefined();
  });
});

describe('error replies', () => {
  test('service error envelope', async () => {
    server.use(
      http.post('/admin/v1/roles', () => {
        return HttpResponse.json(
          { error: { code: 'DUPLICATE_ROLE_NAME', message: "A role named 'NURSE' already exists." } },
          { status: 409 },
        );
      }),
    );

    const error = await errorOf(apiPost('/roles', { name: 'NURSE' }));

    expect(error.status).toBe(409);
    expect(error.code).toBe('DUPLICATE_ROLE_NAME');
    expect(error.message).toBe("A role named 'NURSE' already exists.");
  });

  test('gateway 403 is FORBIDDEN', async () => {
    server.use(
      http.get('/admin/v1/roles', () => {
        return HttpResponse.json(GATEWAY_FORBIDDEN, { status: 403 });
      }),
    );

    const error = await errorOf(apiGetPage('/roles'));

    expect(error.status).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
    expect(error.message).toBe('Access denied: Insufficient permissions');
  });

  test('gateway message body is HTTP_500', async () => {
    server.use(
      http.get('/admin/v1/health', () => {
        return HttpResponse.json(
          { message: 'Invalid Authorization header', status: 500 },
          { status: 500 },
        );
      }),
    );

    const error = await errorOf(apiGet('/health'));

    expect(error.status).toBe(500);
    expect(error.code).toBe('HTTP_500');
    expect(error.message).toBe('Invalid Authorization header');
  });

  test('502 sync failure keeps its code', async () => {
    const message =
      'Permissions saved. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/r-1/sync.';
    server.use(
      http.put('/admin/v1/roles/r-1/permissions', () => {
        return HttpResponse.json(
          { error: { code: 'KEYCLOAK_SYNC_FAILED', message: message } },
          { status: 502 },
        );
      }),
    );

    const error = await errorOf(apiPut('/roles/r-1/permissions', { permissions: [] }));

    expect(error.status).toBe(502);
    expect(error.code).toBe('KEYCLOAK_SYNC_FAILED');
    expect(error.message).toBe(message);
  });

  test('HTML 502 is NETWORK_ERROR, not KEYCLOAK_SYNC_FAILED', async () => {
    server.use(
      http.get('/admin/v1/roles', () => {
        return HttpResponse.html('<html><body>502 Bad Gateway</body></html>', { status: 502 });
      }),
    );

    const error = await errorOf(apiGetPage('/roles'));

    expect(error.status).toBe(502);
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toBe('Could not reach the server. Is the gateway running?');
  });

  test('OK reply that is not JSON is NETWORK_ERROR', async () => {
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.html('<!doctype html><title>CCE Admin</title>');
      }),
    );

    const error = await errorOf(apiGet('/me'));

    expect(error.code).toBe('NETWORK_ERROR');
  });

  test('no answer is NETWORK_ERROR', async () => {
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.error();
      }),
    );

    const error = await errorOf(apiGet('/me'));

    expect(error.status).toBe(0);
    expect(error.code).toBe('NETWORK_ERROR');
    expect(error.message).toBe('Could not reach the server. Is the gateway running?');
  });
});

describe('401', () => {
  test('401 sends the user to log in again', async () => {
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.json(SERVICE_UNAUTHENTICATED, { status: 401 });
      }),
    );

    const call = apiGet('/me');

    expect(await finishesSoon(call)).toBe(false);
    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  test('gateway 401 also logs in again', async () => {
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.json(GATEWAY_UNAUTHORIZED, { status: 401 });
      }),
    );

    const call = apiGet('/me');

    expect(await finishesSoon(call)).toBe(false);
    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  test('second 401 within 60 s does not loop', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.json(SERVICE_UNAUTHENTICATED, { status: 401 });
      }),
    );
    await finishesSoon(apiGet('/me'));
    expect(auth.login).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date('2026-12-03T10:00:59Z'));
    const error = await errorOf(apiGet('/me'));

    expect(error.status).toBe(401);
    expect(error.code).toBe('UNAUTHENTICATED');
    expect(error.message).toBe('Missing or invalid token.');
    expect(auth.login).toHaveBeenCalledTimes(1);
  });

  test('after 60 s a 401 logs in again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T10:00:00Z'));
    server.use(
      http.get('/admin/v1/me', () => {
        return HttpResponse.json(SERVICE_UNAUTHENTICATED, { status: 401 });
      }),
    );
    await finishesSoon(apiGet('/me'));
    expect(auth.login).toHaveBeenCalledTimes(1);

    vi.setSystemTime(new Date('2026-12-03T10:01:00Z'));
    const call = apiGet('/me');

    expect(await finishesSoon(call)).toBe(false);
    expect(auth.login).toHaveBeenCalledTimes(2);
  });
});
