import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import { createTestQueryClient } from './createTestQueryClient';

// Runs a hook on its own, inside a query cache; result.current is what the hook returns now
export function renderHookWithProviders<T>(hook: () => T) {
  const queryClient = createTestQueryClient();
  function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  }
  const result = renderHook(hook, { wrapper: Wrapper });
  return { ...result, queryClient };
}
