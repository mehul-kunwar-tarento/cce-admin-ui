import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { App } from './App';
import { initAuth } from './auth/keycloak';
import { readConfig } from './config';
import type { AppConfig } from './config';
import { LoginFailed } from './pages/LoginFailed';
import { MissingSetting } from './pages/MissingSetting';
import { createQueryClient } from './queryClient';

// A Keycloak object can start only once, so trying again means loading the page again
function reloadPage() {
  window.location.reload();
}

// After Sign out, the browser's Back button can show a saved copy of the app without asking
// Keycloak. Load such a copy again, so the login check runs.
function reloadIfFromBackForwardCache(event: PageTransitionEvent, reload: () => void) {
  if (event.persisted) {
    reload();
  }
}

function messageOf(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  return String(error);
}

// Reads the settings, logs in, and only then shows the app. Until login finishes nothing renders.
export async function start(
  container: HTMLElement,
  reload: () => void = reloadPage,
): Promise<void> {
  window.addEventListener('pageshow', (event) => {
    reloadIfFromBackForwardCache(event, reload);
  });

  const root = createRoot(container);

  let config: AppConfig;
  try {
    config = readConfig(import.meta.env, window.location.origin);
  } catch (error) {
    root.render(<MissingSetting message={messageOf(error)} />);
    return;
  }

  try {
    await initAuth(config);
  } catch (error) {
    console.error('Login failed', error);
    root.render(<LoginFailed onRetry={reload} />);
    return;
  }

  // A router that hears of every move before it happens, so a page can ask before it is left
  const router = createBrowserRouter([{ path: '*', element: <App /> }]);
  root.render(
    <StrictMode>
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </StrictMode>,
  );
}
