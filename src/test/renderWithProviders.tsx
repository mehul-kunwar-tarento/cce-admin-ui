import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import type { InitialEntry } from 'react-router-dom';
import { createTestQueryClient } from './createTestQueryClient';

// Draws a piece of the app with what it needs around it: the query cache and a router that
// starts at the given address (a path, or { pathname, state } to arrive with navigation state).
// The login is faked in setup.ts.
export function renderWithProviders(ui: ReactElement, address: InitialEntry = '/') {
  const queryClient = createTestQueryClient();
  const router = createMemoryRouter([{ path: '*', element: ui }], { initialEntries: [address] });
  const result = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, queryClient, router };
}
