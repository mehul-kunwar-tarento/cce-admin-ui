import { setupServer } from 'msw/node';

// The fake API for tests. Each test adds the answers it needs with server.use(...).
export const server = setupServer();
