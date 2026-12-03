import { act } from 'react';
import { within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { start } from './start';

// A fake login: each test decides what initAuth does
const auth = vi.hoisted(() => {
  return { initAuth: vi.fn() };
});

vi.mock('./auth/keycloak', async (importOriginal) => {
  const real = await importOriginal<typeof import('./auth/keycloak')>();
  return { ...real, initAuth: auth.initAuth };
});

let container: HTMLElement;

beforeEach(() => {
  auth.initAuth.mockReset();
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
    auth.initAuth.mockReturnValue(new Promise(() => {}));

    await act(async () => {
      start(container);
    });

    expect(auth.initAuth).toHaveBeenCalledTimes(1);
    expect(container.innerHTML).toBe('');
  });

  test('shows the app after login', async () => {
    auth.initAuth.mockResolvedValue(undefined);

    await act(async () => {
      await start(container);
    });

    expect(within(container).getByRole('heading', { name: 'CCE Admin' })).toBeInTheDocument();
  });

  test('shows login failed and not the app when Keycloak init fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    auth.initAuth.mockRejectedValue(new Error('Keycloak not reachable'));

    await act(async () => {
      await start(container);
    });

    expect(within(container).getByRole('heading', { name: 'Login failed' })).toBeInTheDocument();
    expect(within(container).getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(within(container).queryByText('CCE Admin')).not.toBeInTheDocument();
  });

  test('missing realm shows only the message', async () => {
    vi.stubEnv('VITE_KEYCLOAK_REALM', '');

    await act(async () => {
      await start(container);
    });

    expect(within(container).getByText('Missing setting VITE_KEYCLOAK_REALM')).toBeInTheDocument();
    expect(auth.initAuth).not.toHaveBeenCalled();
    expect(within(container).queryByText('CCE Admin')).not.toBeInTheDocument();
    expect(within(container).queryByText('Login failed')).not.toBeInTheDocument();
  });
});
