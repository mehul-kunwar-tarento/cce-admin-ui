import { act } from 'react';
import { within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { initAuth as initAuthForTests } from './auth/keycloak';
import { start } from './start';

// The login is faked in the test setup; each test decides what initAuth does
const initAuth = vi.mocked(initAuthForTests);

let container: HTMLElement;

beforeEach(() => {
  initAuth.mockReset();
  vi.stubEnv('VITE_KEYCLOAK_REALM', 'cce');
  container = document.createElement('div');
  document.body.appendChild(container);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  document.body.innerHTML = '';
});

describe('start', () => {
  test('shows nothing before login finishes', async () => {
    initAuth.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      start(container);
    });

    expect(initAuth).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe('');
  });

  test('shows the app after login', async () => {
    initAuth.mockResolvedValue(undefined);

    await act(async () => {
      await start(container);
    });

    expect(await within(container).findByRole('heading', { name: 'Users' })).toBeInTheDocument();
  });

  test('shows login failed and not the app when Keycloak init fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    initAuth.mockRejectedValue(new Error('Keycloak not reachable'));

    await act(async () => {
      await start(container);
    });

    expect(within(container).getByRole('heading', { name: 'Login failed' })).toBeInTheDocument();
    expect(within(container).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(within(container).queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
  });

  test('missing realm shows only the message', async () => {
    vi.stubEnv('VITE_KEYCLOAK_REALM', '');

    await act(async () => {
      await start(container);
    });

    expect(within(container).getByText('Missing setting VITE_KEYCLOAK_REALM')).toBeInTheDocument();
    expect(initAuth).not.toHaveBeenCalled();
    expect(within(container).queryByRole('link', { name: 'Users' })).not.toBeInTheDocument();
    expect(within(container).queryByText('Login failed')).not.toBeInTheDocument();
  });
});
