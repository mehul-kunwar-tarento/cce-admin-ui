import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RequestHandler } from 'msw';
import { describe, expect, test } from 'vitest';
import type { User } from '../api/types';
import { meForbiddenByGateway } from '../test/handlers/me';
import { NURSE, PHARMACIST } from '../test/handlers/roles';
import {
  ALICE,
  OWN_ROLES,
  PROFILE_502,
  profileEmailInUse,
  profileFailed,
  ROLES_502,
  rolesFailed,
  savingUsers,
  SUPERADMIN_USER,
} from '../test/handlers/users';
import { recordRequests } from '../test/recordRequests';
import { renderWithProviders } from '../test/renderWithProviders';
import { screensUpdated } from '../test/screensUpdated';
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

    const heading = screen.getByRole('heading', { level: 1, name: 'alice' });
    // The header only: the Status box has the word ACTIVE too
    expect(within(heading.parentElement as HTMLElement).getByText('ACTIVE')).toBeInTheDocument();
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

    const heading = screen.getByRole('heading', { level: 1, name: 'alice' });
    await waitFor(() =>
      expect(within(heading.parentElement as HTMLElement).getByText('LOCKED')).toBeInTheDocument(),
    );
  });
});

function roleBox(name: string) {
  return within(box('Roles')).getByRole('checkbox', { name: name });
}

function statusRadio(status: string) {
  return within(box('Status')).getByRole('radio', { name: status });
}

function saveRolesButton() {
  return within(box('Roles')).getByRole('button', { name: 'Save roles' });
}

function saveStatusButton() {
  return within(box('Status')).getByRole('button', { name: 'Save status' });
}

// The roles box has loaded its checkboxes
async function rolesShown() {
  await within(box('Roles')).findByRole('checkbox', { name: 'DOCTOR' });
}

describe('UserPage roles and status', () => {
  test('roles box', async () => {
    const recorded = recordRequests('put', '*/admin/v1/users/:id/roles');
    const { user } = await openUser(ALICE.id, [recorded.handler]);
    await rolesShown();
    expect(roleBox('DOCTOR')).toBeChecked();
    expect(roleBox('NURSE')).toBeChecked();
    expect(roleBox('PHARMACIST')).not.toBeChecked();
    expect(saveRolesButton()).toBeDisabled();

    await user.click(roleBox('DOCTOR'));
    await user.click(roleBox('PHARMACIST'));
    await user.click(saveRolesButton());

    expect(await within(box('Roles')).findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies[0]).toEqual({ roleIds: [NURSE.id, PHARMACIST.id] });
    expect(roleBox('DOCTOR')).not.toBeChecked();
    expect(roleBox('PHARMACIST')).toBeChecked();
    expect(saveRolesButton()).toBeDisabled();
  });

  test('roles save disabled until changed', async () => {
    const { user } = await openUser(ALICE.id);
    await rolesShown();

    await user.click(roleBox('DOCTOR'));
    expect(saveRolesButton()).toBeEnabled();
    // Ticked again: the same set, whatever the order
    await user.click(roleBox('DOCTOR'));

    expect(saveRolesButton()).toBeDisabled();
  });

  test('roles at least one', async () => {
    const recorded = recordRequests('put', '*/admin/v1/users/:id/roles');
    const { user } = await openUser(ALICE.id, [recorded.handler]);
    await rolesShown();

    await user.click(roleBox('DOCTOR'));
    await user.click(roleBox('NURSE'));
    await user.click(saveRolesButton());

    expect(await within(box('Roles')).findByText('Pick at least one role.')).toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
  });

  test('status box', async () => {
    const recorded = recordRequests('patch', '*/admin/v1/users/:id/status');
    const { user } = await openUser(ALICE.id, [recorded.handler]);
    expect(statusRadio('ACTIVE')).toBeChecked();
    expect(saveStatusButton()).toBeDisabled();

    await user.click(statusRadio('INACTIVE'));
    await user.click(saveStatusButton());

    const dialog = screen.getByRole('dialog', { name: 'Close the account' });
    expect(dialog).toHaveTextContent(
      'Change alice to INACTIVE? They will be logged out of every console and cannot log in until activated again.',
    );
    expect(recorded.urls).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Change status' }));

    expect(await within(box('Status')).findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies[0]).toEqual({ status: 'INACTIVE' });
    expect(saveStatusButton()).toBeDisabled();
    // The header and the Password box read the fresh user
    const heading = screen.getByRole('heading', { level: 1, name: 'alice' });
    await waitFor(() =>
      expect(
        within(heading.parentElement as HTMLElement).getByText('INACTIVE'),
      ).toBeInTheDocument(),
    );
    expect(
      within(box('Password')).getByRole('button', { name: 'Send reset email' }),
    ).toBeDisabled();
  });

  test('status without question', async () => {
    const recorded = recordRequests('patch', '*/admin/v1/users/:id/status');
    const { user } = await openUser(BOB.id, [recorded.handler]);

    await user.click(statusRadio('LOCKED'));
    await user.click(saveStatusButton());

    expect(await within(box('Status')).findByText('Saved.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(statusRadio('ACTIVE'));
    await user.click(saveStatusButton());

    await waitFor(() => expect(recorded.bodies).toHaveLength(2));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recorded.bodies).toEqual([{ status: 'LOCKED' }, { status: 'ACTIVE' }]);
  });

  test('own user', async () => {
    await openUser(SUPERADMIN_USER.id);
    await within(box('Roles')).findByRole('checkbox', { name: 'SUPER_ADMIN System role' });

    await waitFor(() =>
      expect(
        within(box('Roles')).getByText("You can't change your own roles."),
      ).toBeInTheDocument(),
    );
    expect(
      within(box('Roles')).getByRole('checkbox', { name: 'SUPER_ADMIN System role' }),
    ).toBeDisabled();
    expect(
      within(box('Roles')).queryByRole('button', { name: 'Save roles' }),
    ).not.toBeInTheDocument();
    expect(
      within(box('Status')).getByText("You can't change your own status."),
    ).toBeInTheDocument();
    expect(statusRadio('INACTIVE')).toBeDisabled();
    expect(
      within(box('Status')).queryByRole('button', { name: 'Save status' }),
    ).not.toBeInTheDocument();
    // The own profile and password stay usable
    expect(profileField(/^First name/)).toBeEnabled();
    expect(within(box('Password')).getByRole('button', { name: 'Send reset email' })).toBeEnabled();
  });

  test('own user when /me failed: the server refuses', async () => {
    const { user } = await openUser(SUPERADMIN_USER.id, [meForbiddenByGateway()]);
    await within(box('Roles')).findByRole('checkbox', { name: 'DOCTOR' });

    await user.click(within(box('Roles')).getByRole('checkbox', { name: 'DOCTOR' }));
    await user.click(saveRolesButton());

    expect(await within(box('Roles')).findByText(OWN_ROLES)).toBeInTheDocument();
  });

  test('boxes are independent', async () => {
    const { user } = await openUser(ALICE.id);
    await rolesShown();
    await user.type(profileField(/^First name/), ' Wanjiru');
    await user.click(statusRadio('LOCKED'));

    await user.click(roleBox('PHARMACIST'));
    await user.click(saveRolesButton());
    expect(await within(box('Roles')).findByText('Saved.')).toBeInTheDocument();
    // The user is read again after the save; wait until the screen has really heard of it
    await act(async () => {
      await screensUpdated();
    });

    expect(profileField(/^First name/)).toHaveValue('Alicia Wanjiru');
    expect(saveProfileButton()).toBeEnabled();
    expect(statusRadio('LOCKED')).toBeChecked();
    expect(saveStatusButton()).toBeEnabled();
    expect(roleBox('PHARMACIST')).toBeChecked();
  });

  test('a refetch keeps edits', async () => {
    const { user, queryClient } = await openUser(ALICE.id);
    await rolesShown();
    await user.type(profileField(/^Last name/), '!');
    await user.click(roleBox('PHARMACIST'));

    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['user', ALICE.id] });
      await screensUpdated();
    });

    expect(profileField(/^Last name/)).toHaveValue('Otieno!');
    expect(roleBox('PHARMACIST')).toBeChecked();
    expect(saveRolesButton()).toBeEnabled();
  });

  test('roles partly applied 502', async () => {
    const { user } = await openUser(ALICE.id, [rolesFailed(ROLES_502.partly)]);
    await rolesShown();
    await user.click(roleBox('PHARMACIST'));

    await user.click(saveRolesButton());

    const banner = await within(box('Roles')).findByRole('alert');
    expect(banner).toHaveTextContent(ROLES_502.partly);
    expect(within(banner).queryByRole('button')).not.toBeInTheDocument();
    expect(within(box('Profile')).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(box('Status')).queryByRole('alert')).not.toBeInTheDocument();
    expect(within(box('Password')).queryByRole('alert')).not.toBeInTheDocument();
    // The user record is as it was: the ticks stay, ready to try again
    expect(roleBox('PHARMACIST')).toBeChecked();
    expect(roleBox('DOCTOR')).toBeChecked();
  });

  test('leave question', async () => {
    const { user, router } = await openUser(ALICE.id);
    await rolesShown();
    await user.type(profileField(/^First name/), 'x');
    await user.click(roleBox('PHARMACIST'));

    await user.click(screen.getByRole('link', { name: '← Users' }));

    const dialog = screen.getByRole('dialog', { name: 'Unsaved changes' });
    expect(dialog).toHaveTextContent(
      'You have unsaved changes on Profile, Roles. Leave without saving?',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe(`/users/${ALICE.id}`);
    expect(profileField(/^First name/)).toHaveValue('Aliciax');
  });

  test('no question without edits', async () => {
    const { user, router } = await openUser(ALICE.id);

    await user.click(screen.getByRole('link', { name: '← Users' }));

    await waitFor(() => expect(router.state.location.pathname).toBe('/users'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
