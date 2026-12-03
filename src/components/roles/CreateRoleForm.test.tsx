import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, test } from 'vitest';
import type { Role } from '../../api/types';
import {
  NEW_ROLE_ID,
  ROLES,
  roleCreated,
  roleCreatedSyncFailed,
  roleNameTaken,
  roleNameUsedByPermissionSet,
  roleSynced,
  roleSyncFailed,
  servedRoles,
} from '../../test/handlers/roles';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { CreateRoleForm } from './CreateRoleForm';

const NAME_WARNING = 'The name can never be changed. It is used in Keycloak and the gateway.';

function nameBox() {
  return screen.getByLabelText('Name');
}

function displayNameBox() {
  return screen.getByLabelText('Display name');
}

async function fillAndCreate(name: string, displayName: string) {
  const user = userEvent.setup();
  await user.type(nameBox(), name);
  if (displayName !== '') {
    await user.type(displayNameBox(), displayName);
  }
  await user.click(screen.getByRole('button', { name: 'Create role' }));
}

describe('CreateRoleForm', () => {
  test('warning behind the info button', async () => {
    const user = userEvent.setup();
    renderWithProviders(<CreateRoleForm />);
    const info = screen.getByRole('button', { name: 'About the name' });
    const tooltip = screen.getByRole('tooltip', { hidden: true });

    expect(tooltip).toHaveTextContent(NAME_WARNING);
    expect(tooltip).not.toBeVisible();
    // A screen reader hears it on the Name box without hovering
    expect(nameBox()).toHaveAccessibleDescription(NAME_WARNING);

    await user.hover(info);
    expect(tooltip).toBeVisible();
    await user.unhover(info);
    expect(tooltip).not.toBeVisible();

    await user.tab();
    expect(info).toHaveFocus();
    expect(tooltip).toBeVisible();
    await user.keyboard('{Escape}');
    expect(tooltip).not.toBeVisible();
  });

  test('creates role in capitals', async () => {
    const recorded = recordRequests('post', '*/admin/v1/roles');
    server.use(recorded.handler, roleCreated());
    const user = userEvent.setup();
    renderWithProviders(<CreateRoleForm />);

    await user.type(nameBox(), 'nurse');
    expect(nameBox()).toHaveValue('NURSE');
    await user.type(displayNameBox(), 'Nurse');
    await user.click(screen.getByRole('button', { name: 'Create role' }));

    expect(await screen.findByText('Role NURSE created.')).toBeInTheDocument();
    expect(recorded.bodies).toEqual([{ name: 'NURSE', displayName: 'Nurse' }]);
    expect(nameBox()).toHaveValue('');
    expect(displayNameBox()).toHaveValue('');
  });

  test('success note goes away when typing again', async () => {
    server.use(roleCreated());
    const user = userEvent.setup();
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('nurse', 'Nurse');
    expect(await screen.findByText('Role NURSE created.')).toBeInTheDocument();

    await user.type(nameBox(), '1');

    expect(screen.queryByText('Role NURSE created.')).not.toBeInTheDocument();
  });

  test('invalid name not sent', async () => {
    const recorded = recordRequests('post', '*/admin/v1/roles');
    server.use(recorded.handler);
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('1nurse', '');

    expect(
      await screen.findByText('Use capital letters, digits and _, starting with a letter.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Display name is required.')).toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
  });

  test('duplicate role', async () => {
    server.use(roleNameTaken('SUPER_ADMIN'));
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('super_admin', 'Again');

    const message = "A role named 'SUPER_ADMIN' already exists.";
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(nameBox()).toHaveAccessibleDescription(`${NAME_WARNING} ${message}`);
    expect(nameBox()).toHaveValue('SUPER_ADMIN');
  });

  test('permission set name', async () => {
    server.use(roleNameUsedByPermissionSet());
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('collector_events_write', 'Collector');

    const message =
      'This name is already used by an existing permission set in the gateway. Choose another name.';
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(nameBox()).toHaveAccessibleDescription(`${NAME_WARNING} ${message}`);
  });

  test('502 then re-sync', async () => {
    const created: Role = { ...ROLES[1], id: NEW_ROLE_ID, name: 'NURSE_LEAD' };
    const recordedSync = recordRequests('post', '*/admin/v1/roles/:id/sync');
    server.use(
      roleCreatedSyncFailed(NEW_ROLE_ID),
      ...servedRoles([...ROLES, created]),
      recordedSync.handler,
      roleSynced(),
    );
    const user = userEvent.setup();
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('nurse_lead', 'Nurse lead');

    expect(await screen.findByText('Keycloak or gateway step failed')).toBeInTheDocument();
    expect(
      screen.getByText(
        `Role created. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/${NEW_ROLE_ID}/sync.`,
      ),
    ).toBeInTheDocument();
    expect(nameBox()).toHaveValue('');

    await user.click(await screen.findByRole('button', { name: 'Re-sync' }));

    expect(await screen.findByText('✓ Synced')).toBeInTheDocument();
    expect(screen.queryByText('Keycloak or gateway step failed')).not.toBeInTheDocument();
    expect(recordedSync.urls[0].pathname).toBe(`/admin/v1/roles/${NEW_ROLE_ID}/sync`);
  });

  test('re-sync fails again', async () => {
    const created: Role = { ...ROLES[1], id: NEW_ROLE_ID, name: 'NURSE_LEAD' };
    server.use(
      roleCreatedSyncFailed(NEW_ROLE_ID),
      ...servedRoles([...ROLES, created]),
      roleSyncFailed(NEW_ROLE_ID),
    );
    const user = userEvent.setup();
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('nurse_lead', 'Nurse lead');
    await user.click(await screen.findByRole('button', { name: 'Re-sync' }));

    expect(
      await screen.findByText(
        `Sync failed. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/${NEW_ROLE_ID}/sync.`,
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Re-sync' })).toBeEnabled();
  });

  test('button waits for the server', async () => {
    let answer: () => void = () => {};
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });
    server.use(
      http.post('*/admin/v1/roles', async () => {
        await answered;
      }),
      roleCreated(),
    );
    renderWithProviders(<CreateRoleForm />);

    await fillAndCreate('nurse', 'Nurse');

    const button = await screen.findByRole('button', { name: 'Creating…' });
    expect(button).toBeDisabled();
    expect(screen.queryByText('Role NURSE created.')).not.toBeInTheDocument();

    answer();
    expect(await screen.findByText('Role NURSE created.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('button', { name: 'Create role' })).toBeEnabled());
  });
});
