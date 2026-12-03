// Adds checks such as toBeInTheDocument() to expect()
import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll, vi } from 'vitest';
import { server } from './server';

// Tests never reach Keycloak: a fixed test token and username instead
vi.mock('../auth/keycloak', () => {
  return {
    initAuth: vi.fn(),
    getToken: () => 'test-token',
    getUsername: () => 'superadmin',
    login: vi.fn(),
    logout: vi.fn(),
  };
});

// Any call a test did not plan for fails the test
beforeAll(() => {
  server.listen({ onUnhandledRequest: 'error' });
});

afterEach(() => {
  server.resetHandlers();
  sessionStorage.clear();
  vi.clearAllMocks();
});

afterAll(() => {
  server.close();
});
