import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RequestHandler } from 'msw';
import { describe, expect, test } from 'vitest';
import type { User } from '../../api/types';
import { UsersPage } from '../../pages/UsersPage';
import { meForbiddenByGateway } from '../../test/handlers/me';
import {
  ALICE,
  OWN_STATUS,
  RESET_502,
  resetFailed,
  savingUsers,
  STATUS_502,
  statusFailed,
  SUPERADMIN_USER,
} from '../../test/handlers/users';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';

const BOB: User = {
  ...ALICE,
  id: '5d7f9b1c-3e5a-4c7e-9a1b-2c4e6a8b0d13',
  username: 'bob',
  email: 'bob@example.org',
  firstName: 'Bob',
  status: 'INACTIVE',
};

// alice (ACTIVE), bob (INACTIVE) and the caller; status changes and resets really happen.
// A recorder must come before the handlers that answer, so it is passed in here.
async function openUsers(recorder?: RequestHandler) {
  const handlers: RequestHandler[] = [];
  if (recorder !== undefined) {
    handlers.push(recorder);
  }
  server.use(...handlers, ...savingUsers([ALICE, BOB, SUPERADMIN_USER]));
  const user = userEvent.setup();
  renderWithProviders(<UsersPage />, '/users');
  expect(await screen.findByText('alice')).toBeInTheDocument();
  return user;
}

function rowOf(username: string) {
  const cell = screen.getByText(username, { selector: 'td' });
  return cell.closest('tr') as HTMLElement;
}

function statusOf(username: string): string {
  return within(rowOf(username)).getAllByRole('cell')[2].textContent ?? '';
}

function button(name: string) {
  return screen.getByRole('button', { name: name });
}

describe('UserRowActions', () => {
  test('deactivate with confirm', async () => {
    const recorded = recordRequests('patch', '*/admin/v1/users/:id/status');
    const user = await openUsers(recorded.handler);

    await user.click(button('Deactivate alice'));

    const dialog = screen.getByRole('dialog', { name: 'Deactivate user' });
    expect(dialog).toHaveTextContent(
      'Deactivate alice? They will be logged out of every console and cannot log in until activated again.',
    );
    expect(recorded.urls).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText('alice deactivated.')).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/users/${ALICE.id}/status`);
    expect(recorded.bodies[0]).toEqual({ status: 'INACTIVE' });
    await waitFor(() => expect(statusOf('alice')).toBe('INACTIVE'));
    expect(button('Activate alice')).toBeEnabled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('cancel sends nothing', async () => {
    const recorded = recordRequests('patch', '*/admin/v1/users/:id/status');
    const user = await openUsers(recorded.handler);

    await user.click(button('Deactivate alice'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
    expect(statusOf('alice')).toBe('ACTIVE');
  });

  test('activate', async () => {
    const recorded = recordRequests('patch', '*/admin/v1/users/:id/status');
    const user = await openUsers(recorded.handler);

    await user.click(button('Activate bob'));

    expect(await screen.findByText('bob activated.')).toBeInTheDocument();
    // No question for opening an account
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recorded.bodies[0]).toEqual({ status: 'ACTIVE' });
    await waitFor(() => expect(statusOf('bob')).toBe('ACTIVE'));
    expect(button('Deactivate bob')).toBeEnabled();
  });

  test('own row disabled', async () => {
    await openUsers();

    const deactivate = button('Deactivate superadmin');
    await waitFor(() => expect(deactivate).toBeDisabled());
    expect(deactivate.parentElement).toHaveAttribute('title', "You can't change your own status.");
    expect(button('Deactivate alice')).toBeEnabled();
    expect(button('Deactivate alice').parentElement).not.toHaveAttribute('title');
  });

  test('own row when /me failed: the server refuses', async () => {
    server.use(meForbiddenByGateway());
    const user = await openUsers();

    await user.click(button('Deactivate superadmin'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText(OWN_STATUS)).toBeInTheDocument();
    expect(screen.getByText('superadmin:')).toBeInTheDocument();
    expect(statusOf('superadmin')).toBe('ACTIVE');
  });

  test('reset sent', async () => {
    const recorded = recordRequests('post', '*/admin/v1/users/:id/reset-password');
    const user = await openUsers(recorded.handler);

    await user.click(button('Reset password for alice'));

    expect(
      await screen.findByText('Password reset email sent to alice.o@example.org.'),
    ).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/users/${ALICE.id}/reset-password`);
    expect(recorded.bodies).toEqual([]);
  });

  test('reset disabled when inactive', async () => {
    await openUsers();

    const reset = button('Reset password for bob');
    expect(reset).toBeDisabled();
    expect(reset.parentElement).toHaveAttribute('title', 'Activate the user first.');
    expect(button('Reset password for alice')).toBeEnabled();
  });

  test('reset 502', async () => {
    const user = await openUsers();
    server.use(resetFailed());

    await user.click(button('Reset password for alice'));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent('Keycloak or gateway step failed');
    expect(banner).toHaveTextContent(RESET_502);
    // Nothing to retry from here: no button in the banner
    expect(within(banner).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('alice:')).toBeInTheDocument();
  });

  test('status 502: nothing changed', async () => {
    const user = await openUsers();
    server.use(statusFailed(STATUS_502.notChanged));

    await user.click(button('Deactivate alice'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }));

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(STATUS_502.notChanged);
    expect(within(banner).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(statusOf('alice')).toBe('ACTIVE');
  });

  test('view opens the user page', async () => {
    await openUsers();

    expect(screen.getByRole('link', { name: 'View alice' })).toHaveAttribute(
      'href',
      `/users/${ALICE.id}`,
    );
  });
});
