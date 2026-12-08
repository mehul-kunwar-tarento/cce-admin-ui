import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RequestHandler } from 'msw';
import { describe, expect, test } from 'vitest';
import { DOCTOR, NURSE, rolesForbiddenByGateway } from '../test/handlers/roles';
import {
  CREATE_502,
  createEmailInKeycloak,
  createEmailInUse,
  createFailed,
  createRefusedByKeycloak,
  createUsernameTaken,
  NEW_USER_ID,
  savingUsers,
  USERS,
} from '../test/handlers/users';
import { recordRequests } from '../test/recordRequests';
import { renderWithProviders } from '../test/renderWithProviders';
import { server } from '../test/server';
import { NewUserPage } from './NewUserPage';

// The New user page; creates really happen. Extra handlers (a recorder, or a refusal) go first.
async function openNewUser(first: RequestHandler[] = []) {
  const recorded = recordRequests('post', '*/admin/v1/users');
  server.use(recorded.handler, ...first, ...savingUsers(USERS));
  const user = userEvent.setup();
  const { router } = renderWithProviders(<NewUserPage />, '/users/new');
  await screen.findByRole('checkbox', { name: 'DOCTOR' });
  return { user, router, recorded };
}

function box(label: RegExp) {
  return screen.getByRole('textbox', { name: label });
}

async function fillGoodUser(user: ReturnType<typeof userEvent.setup>) {
  await user.type(box(/^Username/), 'U4_Check');
  await user.type(box(/^Email/), 'U4_Check@cce.local');
  await user.type(box(/^First name/), 'U4');
  await user.type(box(/^Last name/), 'Check');
  await user.click(screen.getByRole('checkbox', { name: 'DOCTOR' }));
  await user.click(screen.getByRole('checkbox', { name: 'NURSE' }));
}

function createButton() {
  return screen.getByRole('button', { name: 'Create user' });
}

describe('NewUserPage', () => {
  test('creates with one post', async () => {
    const { user, router, recorded } = await openNewUser();
    await fillGoodUser(user);
    await user.type(box(/^Facility scope/), '  U4-TEST ');

    await user.click(createButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/users/${NEW_USER_ID}`));
    expect(router.state.location.state).toEqual({ created: true });
    expect(recorded.bodies).toEqual([
      {
        username: 'U4_Check',
        email: 'U4_Check@cce.local',
        firstName: 'U4',
        lastName: 'Check',
        facilityScope: 'U4-TEST',
        roleIds: [DOCTOR.id, NURSE.id],
      },
    ]);
  });

  test('system roles can be given and are marked', async () => {
    await openNewUser();

    const superAdmin = screen.getByRole('checkbox', { name: 'SUPER_ADMIN System role' });
    expect(superAdmin).toBeEnabled();
    expect(screen.getAllByRole('checkbox')).toHaveLength(4);
  });

  test('invalid form not sent', async () => {
    const { user, recorded } = await openNewUser();
    await user.type(box(/^Username/), 'ab');
    await user.type(box(/^Email/), 'not-an-email');
    await user.type(box(/^Last name/), 'Check');

    await user.click(createButton());

    expect(
      await screen.findByText("Use 3–255 characters (spaces at the ends don't count)."),
    ).toBeInTheDocument();
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument();
    expect(screen.getByText('First name is required.')).toBeInTheDocument();
    expect(screen.getByText('Pick at least one role.')).toBeInTheDocument();
    expect(box(/^Username/)).toHaveAttribute('aria-invalid', 'true');
    expect(recorded.urls).toHaveLength(0);
  });

  test('3 characters pass', async () => {
    const { user, router, recorded } = await openNewUser();
    await fillGoodUser(user);
    await user.clear(box(/^Username/));
    await user.type(box(/^Username/), 'abc');

    await user.click(createButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/users/${NEW_USER_ID}`));
    expect(recorded.bodies).toHaveLength(1);
  });

  test('blank facility left out', async () => {
    const { user, router, recorded } = await openNewUser();
    await fillGoodUser(user);
    await user.type(box(/^Facility scope/), '   ');

    await user.click(createButton());

    await waitFor(() => expect(router.state.location.pathname).toBe(`/users/${NEW_USER_ID}`));
    expect(recorded.bodies[0]).not.toHaveProperty('facilityScope');
  });

  test('email in use', async () => {
    const { user, router } = await openNewUser([createEmailInUse('u4_check@cce.local')]);
    await fillGoodUser(user);

    await user.click(createButton());

    const message = await screen.findByText(
      'Email u4_check@cce.local is already used by another user.',
    );
    expect(message).toHaveAttribute('id', 'new-email-error');
    expect(box(/^Email/)).toHaveAttribute('aria-invalid', 'true');
    expect(router.state.location.pathname).toBe('/users/new');
  });

  test('keycloak account with that email', async () => {
    const { user } = await openNewUser([createEmailInKeycloak()]);
    await fillGoodUser(user);

    await user.click(createButton());

    const message = await screen.findByText(
      "Keycloak already has an account with this username or email that this service doesn't know. An operator must remove or link it.",
    );
    expect(message).toHaveAttribute('id', 'new-email-error');
  });

  test('username in use', async () => {
    const { user } = await openNewUser([createUsernameTaken('u4_check')]);
    await fillGoodUser(user);

    await user.click(createButton());

    const message = await screen.findByText('Username u4_check is already taken.');
    expect(message).toHaveAttribute('id', 'new-username-error');
    expect(box(/^Username/)).toHaveAttribute('aria-invalid', 'true');
  });

  test('502', async () => {
    const { user, router } = await openNewUser([createFailed(CREATE_502.notSaved)]);
    await fillGoodUser(user);

    await user.click(createButton());

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent('Keycloak or gateway step failed');
    expect(banner).toHaveTextContent(CREATE_502.notSaved);
    expect(within(banner).queryByRole('button')).not.toBeInTheDocument();
    // Nothing was created: what was typed stays, and so does the page
    expect(box(/^Username/)).toHaveValue('U4_Check');
    expect(router.state.location.pathname).toBe('/users/new');
    expect(createButton()).toBeEnabled();
  });

  test('400 at the top', async () => {
    const { user } = await openNewUser([
      createRefusedByKeycloak('firstName error-invalid-character'),
    ]);
    await fillGoodUser(user);

    await user.click(createButton());

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      'Keycloak refused the user: firstName error-invalid-character. Nothing was created.',
    );
  });

  test('leave question', async () => {
    const { user, router } = await openNewUser();
    await user.type(box(/^Username/), 'half');

    await user.click(screen.getByRole('link', { name: 'Cancel' }));

    const dialog = screen.getByRole('dialog', { name: 'Unsaved changes' });
    expect(dialog).toHaveTextContent('You have unsaved changes on New user. Leave without saving?');
    await user.click(within(dialog).getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe('/users/new');
    expect(box(/^Username/)).toHaveValue('half');
  });

  test('roles not readable', async () => {
    server.use(rolesForbiddenByGateway());
    renderWithProviders(<NewUserPage />, '/users/new');

    expect(
      await screen.findByText(
        "You don't have permission to view roles. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  });
});
