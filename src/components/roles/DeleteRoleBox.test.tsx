import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { App } from '../../App';
import {
  DOCTOR,
  roleDeleted,
  roleDeletedSyncFailed,
  roleInUse,
} from '../../test/handlers/roles';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';

const QUESTION =
  'Delete DOCTOR? Its menus and permissions are removed too, and the gateway deletes its Keycloak role.';

async function openDoctorAndAskToDelete() {
  const user = userEvent.setup();
  const rendered = renderWithProviders(<App />, `/roles/${DOCTOR.id}`);
  await user.click(await screen.findByRole('button', { name: 'Delete role' }));
  return { user: user, router: rendered.router };
}

describe('DeleteRoleBox', () => {
  test('deletes', async () => {
    const recorded = recordRequests('delete', '*/admin/v1/roles/:id');
    server.use(recorded.handler, roleDeleted());
    const { user, router } = await openDoctorAndAskToDelete();

    const dialog = screen.getByRole('dialog', { name: 'Delete role' });
    expect(dialog).toHaveAccessibleDescription(QUESTION);
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Role DOCTOR deleted.')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/roles');
    expect(recorded.urls.map((url) => url.pathname)).toEqual([`/admin/v1/roles/${DOCTOR.id}`]);
  });

  test('cancel sends nothing', async () => {
    const recorded = recordRequests('delete', '*/admin/v1/roles/:id');
    server.use(recorded.handler);
    const { user } = await openDoctorAndAskToDelete();

    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
  });

  test('in use', async () => {
    server.use(roleInUse('DOCTOR'));
    const { user, router } = await openDoctorAndAskToDelete();

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(
      await screen.findByText(
        "'DOCTOR' is still held by at least one user (active or not). Remove it from those users first. Nothing was deleted.",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/roles/${DOCTOR.id}`);
  });

  test('502 after delete', async () => {
    server.use(roleDeletedSyncFailed('DOCTOR'));
    const { user, router } = await openDoctorAndAskToDelete();

    await user.click(screen.getByRole('button', { name: 'Delete' }));

    expect(await screen.findByText('Keycloak or gateway step failed')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Role deleted. Keycloak still has realm role DOCTOR until the next successful sync of any role. No user in this service holds it.',
      ),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/roles');
    expect(screen.queryByRole('button', { name: 'Re-sync' })).not.toBeInTheDocument();
  });
});
