import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import {
  manyUsers,
  NEVER_LOGGED_IN,
  servedUsers,
  USERS,
  usersForbiddenByGateway,
} from '../test/handlers/users';
import { recordRequests } from '../test/recordRequests';
import { renderWithProviders } from '../test/renderWithProviders';
import { App } from '../App';
import { server } from '../test/server';
import { UsersPage } from './UsersPage';

function rowOf(username: string) {
  const cell = screen.getByText(username, { selector: 'td' });
  return cell.closest('tr') as HTMLElement;
}

// The six data cells; the seventh holds the row's buttons
function cellTexts(row: HTMLElement): string[] {
  const texts: string[] = [];
  for (const cell of within(row).getAllByRole('cell').slice(0, 6)) {
    texts.push(cell.textContent ?? '');
  }
  return texts;
}

describe('UsersPage', () => {
  test('columns and pages', async () => {
    const recorded = recordRequests('get', '*/admin/v1/users');
    // 26 users: the six local ones, then user_001 to user_020
    server.use(recorded.handler, ...servedUsers([...USERS, ...manyUsers(20)]));
    const user = userEvent.setup();
    const { router } = renderWithProviders(<UsersPage />, '/users');

    expect(await screen.findByText('alice')).toBeInTheDocument();
    const headers: string[] = [];
    for (const header of screen.getAllByRole('columnheader')) {
      headers.push(header.textContent ?? '');
    }
    expect(headers).toEqual([
      'Username',
      'Email',
      'Status',
      'Roles',
      'Facility scope',
      'Last login',
      'Actions',
    ]);
    expect(cellTexts(rowOf('alice'))).toEqual([
      'alice',
      'alice.o@example.org',
      'ACTIVE',
      'DOCTOR, NURSE',
      'KE-002',
      '29 Nov 2026, 21:18',
    ]);
    expect(cellTexts(rowOf(NEVER_LOGGED_IN.username))).toEqual([
      NEVER_LOGGED_IN.username,
      NEVER_LOGGED_IN.email,
      'ACTIVE',
      'FACILITY_ADMIN_1796103955843',
      '—',
      'Not recorded',
    ]);
    expect(screen.getByText('user_014')).toBeInTheDocument();
    expect(screen.queryByText('user_015')).not.toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(recorded.urls[0].search).toBe('?page=1&pageSize=20');

    await user.click(screen.getByRole('button', { name: 'Next ›' }));

    expect(await screen.findByText('user_015')).toBeInTheDocument();
    expect(screen.queryByText('alice')).not.toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(router.state.location.search).toBe('?page=2');
    expect(recorded.urls[recorded.urls.length - 1].search).toBe('?page=2&pageSize=20');
  });

  test('403 inline', async () => {
    server.use(usersForbiddenByGateway());
    renderWithProviders(<UsersPage />, '/users');

    expect(
      await screen.findByText(
        "You don't have permission to view users. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Access denied: Insufficient permissions')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('empty result', async () => {
    renderWithProviders(<UsersPage />, '/users?status=LOCKED');

    expect(await screen.findByText('No users match these filters.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  test('new user button opens the form', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, '/users');

    await user.click(await screen.findByRole('link', { name: '+ New user' }));

    expect(await screen.findByRole('heading', { name: 'New user' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/users/new');
  });
});
