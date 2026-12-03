import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { AppConfig } from '../config';

// The test setup fakes this module for every other test; here the real one is tested
vi.unmock('./keycloak');

// The fake keycloak-js. `vi.hoisted` makes these exist before `vi.mock` below runs.
const fake = vi.hoisted(() => {
  return {
    options: [] as unknown[],
    init: vi.fn(),
    updateToken: vi.fn(),
    login: vi.fn(),
    logout: vi.fn(),
  };
});

vi.mock('keycloak-js', () => {
  class FakeKeycloak {
    token = 'token-from-login';
    tokenParsed = { preferred_username: 'superadmin' };
    init = fake.init;
    updateToken = fake.updateToken;
    login = fake.login;
    logout = fake.logout;

    constructor(options: unknown) {
      fake.options.push(options);
    }
  }
  return { default: FakeKeycloak };
});

const CONFIG: AppConfig = {
  keycloakUrl: 'http://localhost:8180',
  keycloakRealm: 'cce',
  keycloakClientId: 'cce-admin-ui',
  apiBaseUrl: '',
};

// A fresh copy of the module for each test, so no Keycloak object is left over
async function loadAuth() {
  return import('./keycloak');
}

beforeEach(() => {
  vi.resetModules();
  fake.options.length = 0;
  fake.init.mockReset();
  fake.updateToken.mockReset();
  fake.login.mockReset();
  fake.logout.mockReset();
  fake.init.mockResolvedValue(true);
});

afterEach(() => {
  vi.useRealTimers();
});

describe('initAuth', () => {
  test('starts the login with PKCE S256 and login-required', async () => {
    const auth = await loadAuth();

    await auth.initAuth(CONFIG);

    expect(fake.options).toEqual([
      { url: 'http://localhost:8180', realm: 'cce', clientId: 'cce-admin-ui' },
    ]);
    expect(fake.init).toHaveBeenCalledWith(
      expect.objectContaining({ onLoad: 'login-required', pkceMethod: 'S256' }),
    );
  });

  test('refreshes every 60 s and logs in again when refresh fails', async () => {
    vi.useFakeTimers();
    const auth = await loadAuth();
    fake.updateToken.mockResolvedValue(true);
    await auth.initAuth(CONFIG);

    await vi.advanceTimersByTimeAsync(59_000);
    expect(fake.updateToken).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1_000);
    expect(fake.updateToken).toHaveBeenCalledTimes(1);
    expect(fake.updateToken).toHaveBeenCalledWith(70);
    expect(fake.login).not.toHaveBeenCalled();

    fake.updateToken.mockRejectedValue(new Error('session ended'));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fake.updateToken).toHaveBeenCalledTimes(2);
    expect(fake.login).toHaveBeenCalledTimes(1);
  });

  test('fails when Keycloak finishes without a login', async () => {
    const auth = await loadAuth();
    fake.init.mockResolvedValue(false);

    await expect(auth.initAuth(CONFIG)).rejects.toThrow('Keycloak finished without a login');
  });
});

describe('after login', () => {
  test('token, username and sign-out', async () => {
    const auth = await loadAuth();
    await auth.initAuth(CONFIG);

    expect(auth.getToken()).toBe('token-from-login');
    expect(auth.getUsername()).toBe('superadmin');

    await auth.logout();
    expect(fake.logout).toHaveBeenCalledWith({ redirectUri: `${window.location.origin}/` });
  });

  test('nothing to read before login', async () => {
    const auth = await loadAuth();

    expect(auth.getToken()).toBeUndefined();
    expect(auth.getUsername()).toBe('');
  });
});
