import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RequestHandler } from 'msw';
import { describe, expect, test } from 'vitest';
import type { User } from '../api/types';
import {
  ALICE,
  PROFILE_502,
  profileEmailInUse,
  profileFailed,
  savingUsers,
  SUPERADMIN_USER,
} from '../test/handlers/users';
import { recordRequests } from '../test/recordRequests';
import { renderWithProviders } from '../test/renderWithProviders';
import { server } from '../test/server';
import { App } from '../App';

const BOB: User = {
  ...ALICE,
  id: '5d7f9b1c-3e5a-4c7e-9a1b-2c4e6a8b0d13',
  username: 'bob',
  email: 'bob@example.org',
  firstName: 'Bob',
  status: 'INACTIVE',
};

const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

// A user's page, inside the whole app so its route gives the id; saves really change the user.
// Extra handlers (a recorder, a refusal) go first.
async function openUser(userId: string, first: RequestHandler[] = []) {
  server.use(...first, ...savingUsers([ALICE, BOB, SUPERADMIN_USER]));
  const user = userEvent.setup();
  const rendered = renderWithProviders(<App />, `/users/${userId}`);
  await screen.findByRole('heading', { level: 1 });
  return { user, ...rendered };
}

function box(name: string) {
  return screen.getByRole('region', { name: name });
}

function profileField(label: RegExp) {
  return within(box('Profile')).getByRole('textbox', { name: label });
}

function saveProfileButton() {
  return within(box('Profile')).getByRole('button', { name: 'Save profile' });
}

describe('UserPage', () => {
  test('header', async () => {
    await openUser(ALICE.id);

    expect(screen.getByRole('heading', { level: 1, name: 'alice' })).toBeInTheDocument();
    expect(screen.getByText('ACTIVE')).toBeInTheDocument();
    expect(screen.getByText(/Created 27 Nov 2026/)).toBeInTheDocument();
    expect(screen.getByText('29 Nov 2026, 21:18')).toBeInTheDocument();
    expect(screen.queryByText(/User created/)).not.toBeInTheDocument();
  });

  test('created note', async () => {
    server.use(...savingUsers([ALICE]));
    renderWithProviders(<App />, { pathname: `/users/${ALICE.id}`, state: { created: true } });

    expect(
      await screen.findByText(
        'User created. They have no password yet: use Reset password to send them the set-password email.',
      ),
    ).toBeInTheDocument();
  });

  test('profile box', async () => {
    const recorded = recordRequests('put', '*/admin/v1/users/:id');
    const { user } = await openUser(ALICE.id, [recorded.handler]);
    expect(within(box('Profile')).getByText('alice')).toBeInTheDocument();
    expect(saveProfileButton()).toBeDisabled();

    await user.type(profileField(/^Last name/), ' Kamau');
    await user.click(saveProfileButton());

    expect(await within(box('Profile')).findByText('Saved.')).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/users/${ALICE.id}`);
    expect(recorded.bodies[0]).toEqual({
      firstName: 'Alicia',
      lastName: 'Otieno Kamau',
      email: 'alice.o@example.org',
      facilityScope: 'KE-002',
    });
    expect(profileField(/^Last name/)).toHaveValue('Otieno Kamau');
    expect(saveProfileButton()).toBeDisabled();
  });

  test('profile save disabled until changed', async () => {
    const { user } = await openUser(ALICE.id);

    await user.type(profileField(/^First name/), 'x');
    expect(saveProfileButton()).toBeEnabled();
    await user.type(profileField(/^First name/), '{Backspace}');

    expect(saveProfileButton()).toBeDisabled();
  });

  test('facility cleared sends null', async () => {
    const recorded = recordRequests('put', '*/admin/v1/users/:id');
    const { user } = await openUser(ALICE.id, [recorded.handler]);

    await user.clear(profileField(/^Facility scope/));
    await user.type(profileField(/^Facility scope/), '   ');
    await user.click(saveProfileButton());

    expect(await within(box('Profile')).findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies[0]).toEqual({
      firstName: 'Alicia',
      lastName: 'Otieno',
      email: 'alice.o@example.org',
      facilityScope: null,
    });
    expect(profileField(/^Facility scope/)).toHaveValue('');
  });

  test('profile email in use', async () => {
    const { user } = await openUser(ALICE.id, [profileEmailInUse('bob@example.org')]);

    await user.clear(profileField(/^Email/));
    await user.type(profileField(/^Email/), 'BOB@example.org');
    await user.click(saveProfileButton());

    const message = await screen.findByText(
      'Email bob@example.org is already used by another user.',
    );
    expect(message).toHaveAttribute('id', 'profile-email-error');
    expect(profileField(/^Email/)).toHaveAttribute('aria-invalid', 'true');
    expect(within(box('Profile')).queryByText('Saved.')).not.toBeInTheDocument();
  });

  test('profile 502', async () => {
    const { user } = await openUser(ALICE.id, [profileFailed(PROFILE_502.notChanged)]);

    await user.type(profileField(/^First name/), 'X');
    await user.click(saveProfileButton());

    const banner = await within(box('Profile')).findByRole('alert');
    expect(banner).toHaveTextContent(PROFILE_502.notChanged);
    expect(within(banner).queryByRole('button')).not.toBeInTheDocument();
    // Nothing was changed: the edit stays, ready to try again
    expect(profileField(/^First name/)).toHaveValue('AliciaX');
    expect(saveProfileButton()).toBeEnabled();
    expect(within(box('Password')).queryByRole('alert')).not.toBeInTheDocument();
  });

  test('password box', async () => {
    const recorded = recordRequests('post', '*/admin/v1/users/:id/reset-password');
    const { user } = await openUser(ALICE.id, [recorded.handler]);
    expect(
      within(box('Password')).getByText(/set-password email to alice.o@example.org/),
    ).toBeInTheDocument();

    await user.click(within(box('Password')).getByRole('button', { name: 'Send reset email' }));

    expect(
      await within(box('Password')).findByText('Password reset email sent to alice.o@example.org.'),
    ).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/users/${ALICE.id}/reset-password`);
  });

  test('password box disabled for an inactive user', async () => {
    await openUser(BOB.id);

    const send = within(box('Password')).getByRole('button', { name: 'Send reset email' });
    expect(send).toBeDisabled();
    expect(send.parentElement).toHaveAttribute('title', 'Activate the user first.');
  });

  test('unknown id', async () => {
    server.use(...savingUsers([ALICE]));
    renderWithProviders(<App />, `/users/${UNKNOWN_ID}`);

    expect(await screen.findByText(`No user with id ${UNKNOWN_ID}.`)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Users' })).toHaveAttribute('href', '/users');
    expect(screen.queryByRole('region', { name: 'Profile' })).not.toBeInTheDocument();
  });

  test('not a UUID', async () => {
    renderWithProviders(<App />, '/users/abc');

    expect(
      await screen.findByText('Invalid request: id has an invalid value.'),
    ).toBeInTheDocument();
  });
});

describe('UserPage reads the latest', () => {
  test('header follows a later read of the user', async () => {
    const { queryClient } = await openUser(ALICE.id);

    queryClient.setQueryData(['user', ALICE.id], { ...ALICE, status: 'LOCKED' });

    await waitFor(() => expect(screen.getByText('LOCKED')).toBeInTheDocument());
  });
});
