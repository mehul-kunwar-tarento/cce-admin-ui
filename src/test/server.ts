import { setupServer } from 'msw/node';
import { meHandlers } from './handlers/me';

// The fake API for tests. It answers /me for every test; a test adds or replaces answers
// with server.use(...), and they are reset after each test.
export const server = setupServer(...meHandlers);
