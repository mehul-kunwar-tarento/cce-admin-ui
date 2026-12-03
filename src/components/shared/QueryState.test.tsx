import { screen } from '@testing-library/react';
import { useQuery } from '@tanstack/react-query';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, test } from 'vitest';
import { Route, Routes } from 'react-router-dom';
import { apiGet } from '../../api/client';
import { Layout } from '../layout/Layout';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { QueryState } from './QueryState';

// A small page that reads a list the way the real screens will
function ThingsPage() {
  const things = useQuery({ queryKey: ['things'], queryFn: () => apiGet<string[]>('/things') });
  return (
    <section>
      <h1>Things</h1>
      <QueryState query={things} forbiddenAction="view things">
        {(names) => <p>Loaded: {names.join(', ')}</p>}
      </QueryState>
    </section>
  );
}

function renderThingsInShell() {
  renderWithProviders(
    <Routes>
      <Route element={<Layout />}>
        <Route path="things" element={<ThingsPage />} />
      </Route>
    </Routes>,
    '/things',
  );
}

function answerThings(answer: () => Response | Promise<Response>) {
  server.use(http.get('*/admin/v1/things', answer));
}

describe('QueryState', () => {
  test('spinner while loading', async () => {
    // The server never answers
    answerThings(async () => {
      await delay('infinite');
      return HttpResponse.json({ data: [] });
    });
    renderThingsInShell();

    expect(await screen.findByRole('status')).toHaveTextContent('Loading…');
  });

  test('content when loaded', async () => {
    answerThings(() => HttpResponse.json({ data: ['a', 'b'] }));
    renderThingsInShell();

    expect(await screen.findByText('Loaded: a, b')).toBeInTheDocument();
  });

  test('403 is shown inline', async () => {
    answerThings(() =>
      HttpResponse.json(
        { error: 'Forbidden', message: 'Access denied: Insufficient permissions', status: 403 },
        { status: 403 },
      ),
    );
    renderThingsInShell();

    expect(
      await screen.findByText(
        "You don't have permission to view things. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
    // Inside the page: its heading, the sidebar and the header are still there
    expect(screen.getByRole('heading', { name: 'Things' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.queryByText(/Loaded/)).not.toBeInTheDocument();
  });

  test('network error shows the gateway message', async () => {
    answerThings(() => HttpResponse.error());
    renderThingsInShell();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not reach the server. Is the gateway running?',
    );
  });

  test('500 shows the server message with its reference', async () => {
    const message =
      'Something went wrong on our side. The change in this request was not saved. Try again; if it keeps failing, report reference 7f3a9c2e.';
    answerThings(() =>
      HttpResponse.json({ error: { code: 'INTERNAL_ERROR', message: message } }, { status: 500 }),
    );
    renderThingsInShell();

    expect(await screen.findByRole('alert')).toHaveTextContent(message);
  });
});
