import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import { describe, expect, test, vi } from 'vitest';
import { App } from '../../App';
import type { Permission } from '../../api/types';
import {
  meRow,
  permissionsWithoutMeMenus,
  savingRolePermissions,
  savingRolePermissionsSyncFails,
} from '../../test/handlers/rolePermissions';
import { DOCTOR, roleSynced, roleSyncFailed, SUPER_ADMIN_ROLE } from '../../test/handlers/roles';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { PermissionsTable } from './PermissionsTable';

const PERMISSIONS_PATH = '*/admin/v1/roles/:id/permissions';

const USERS_ROW: Permission = {
  id: 27,
  httpMethod: 'GET',
  uriPattern: '/admin/v1/users',
  description: 'List users',
  resourceCategory: 'Users',
};

const LOADED: Permission[] = [meRow(26), USERS_ROW];

// The table on its own, for what it does before anything is sent
function drawTable(loaded: Permission[] = LOADED) {
  const user = userEvent.setup();
  const onSave = vi.fn();
  renderWithProviders(
    <PermissionsTable
      role={DOCTOR}
      loaded={loaded}
      saving={false}
      syncing={false}
      onSave={onSave}
      onEdit={() => {}}
      syncButton={() => null}
    />,
  );
  return { user, onSave };
}

// The real tab inside the app, talking to the fake API
async function openPermissions(roleId: string, roleName: string) {
  const user = userEvent.setup();
  const rendered = renderWithProviders(<App />, `/roles/${roleId}/permissions`);
  await screen.findByRole('heading', { name: `Permissions for ${roleName}` });
  return { user, ...rendered };
}

function box(name: string, row: number) {
  return screen.getByRole('textbox', { name: `${name}, row ${row}` });
}

function method(row: number) {
  return screen.getByRole('combobox', { name: `Method, row ${row}` });
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save permissions' });
}

function addRowButton() {
  return screen.getByRole('button', { name: '+ Add row' });
}

// The Re-sync next to Save, not the one inside the banner
function resyncButton() {
  const buttons = screen.getAllByRole('button', { name: 'Re-sync' });
  return buttons[0];
}

// The query cache tells the screen about new data a moment later (on a timer), not at once
function screensUpdated() {
  return new Promise((resolve) => setTimeout(resolve, 20));
}

async function addUsersRow(user: ReturnType<typeof userEvent.setup>, row: number) {
  await user.click(addRowButton());
  await user.type(box('URI pattern', row), '/admin/v1/users');
}

describe('PermissionsTable', () => {
  test('shows rows', () => {
    drawTable();

    expect(method(1)).toHaveValue('GET');
    expect(box('URI pattern', 1)).toHaveValue('/admin/v1/me/**');
    expect(box('Description', 1)).toHaveValue('');
    expect(box('Category', 1)).toHaveValue('');
    expect(method(2)).toHaveValue('GET');
    expect(box('URI pattern', 2)).toHaveValue('/admin/v1/users');
    expect(box('Description', 2)).toHaveValue('List users');
    expect(box('Category', 2)).toHaveValue('Users');
    expect(box('Description', 2)).toHaveAttribute('title', 'List users');
    expect(box('Description', 1)).not.toHaveAttribute('title');
    expect(
      screen.getByText(
        'Every role must keep a GET row that opens /admin/v1/me/menus, e.g. GET /admin/v1/me/** (new roles get this automatically).',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/\* matches one part of a path/)).toBeInTheDocument();
  });

  test('marks duplicate', async () => {
    const { user } = drawTable();

    await user.click(addRowButton());
    await user.type(box('URI pattern', 3), '/admin/v1/me/**');

    expect(screen.getAllByText('Duplicate of row 1: only the first is saved.')).toHaveLength(1);
    expect(box('URI pattern', 3)).toHaveAccessibleDescription(
      'Duplicate of row 1: only the first is saved.',
    );
    expect(box('URI pattern', 1)).not.toHaveAccessibleDescription(/Duplicate/);
  });

  test('unchanged and reordered keep save disabled', async () => {
    const { user } = drawTable();
    expect(saveButton()).toBeDisabled();

    // Row 1 removed and typed again at the bottom: the same list in another order
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }));
    expect(saveButton()).toBeEnabled();
    await user.click(addRowButton());
    await user.type(box('URI pattern', 2), '/admin/v1/me/**');
    expect(saveButton()).toBeDisabled();

    // Spaces around a value are trimmed before comparing
    await user.type(box('Description', 1), '  ');
    expect(saveButton()).toBeDisabled();

    await user.type(box('Description', 1), 'x');
    expect(saveButton()).toBeEnabled();
  });

  test('duplicate only keeps save disabled', async () => {
    const { user } = drawTable();

    await addUsersRow(user, 3);
    await user.type(box('Description', 3), 'Another note');

    // The server keeps only the first row, so this saves nothing new
    expect(screen.getByText('Duplicate of row 2: only the first is saved.')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  test('empty list disables save', async () => {
    const { user } = drawTable();
    expect(screen.queryByText('Add at least one row')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove row 2' }));
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }));

    expect(screen.getByText('Add at least one row')).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();
  });

  test('invalid pattern not sent', async () => {
    const { user, onSave } = drawTable();

    await user.click(addRowButton());
    await user.type(box('URI pattern', 3), 'admin/x');
    await user.click(saveButton());

    expect(await screen.findByText('Must start with /.')).toBeInTheDocument();
    expect(box('URI pattern', 3)).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });

  test('sends cleaned rows', async () => {
    const { user, onSave } = drawTable();

    await user.click(addRowButton());
    await user.selectOptions(method(3), 'POST');
    await user.type(box('URI pattern', 3), '  /admin/v1/users  ');
    await user.type(box('Description', 3), '   ');
    await user.type(box('Category', 3), ' Users ');
    await user.click(saveButton());

    expect(onSave).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledWith([
      {
        httpMethod: 'GET',
        uriPattern: '/admin/v1/me/**',
        description: null,
        resourceCategory: null,
      },
      {
        httpMethod: 'GET',
        uriPattern: '/admin/v1/users',
        description: 'List users',
        resourceCategory: 'Users',
      },
      {
        httpMethod: 'POST',
        uriPattern: '/admin/v1/users',
        description: null,
        resourceCategory: 'Users',
      },
    ]);
  });
});

describe('Permissions tab', () => {
  test('save shows synced', async () => {
    const recordedPut = recordRequests('put', PERMISSIONS_PATH);
    const recordedGet = recordRequests('get', PERMISSIONS_PATH);
    server.use(
      recordedPut.handler,
      recordedGet.handler,
      ...savingRolePermissions(DOCTOR.id, [meRow(26)]),
    );
    const { user } = await openPermissions(DOCTOR.id, 'DOCTOR');

    await addUsersRow(user, 2);
    await user.click(saveButton());

    expect(await screen.findByText('✓ Saved and synced.')).toBeInTheDocument();
    expect(recordedPut.bodies).toEqual([
      {
        permissions: [
          {
            httpMethod: 'GET',
            uriPattern: '/admin/v1/me/**',
            description: null,
            resourceCategory: null,
          },
          {
            httpMethod: 'GET',
            uriPattern: '/admin/v1/users',
            description: null,
            resourceCategory: null,
          },
        ],
      },
    ]);
    // The rows were read again and the table starts from them
    expect(recordedGet.urls).toHaveLength(2);
    expect(box('URI pattern', 2)).toHaveValue('/admin/v1/users');
    expect(saveButton()).toBeDisabled();

    // Editing again clears the old note
    await user.type(box('Description', 2), 'List users');
    expect(screen.queryByText('✓ Saved and synced.')).not.toBeInTheDocument();
  });

  test('locks the table while saving', async () => {
    let answer: () => void = () => {};
    const held = new Promise<void>((resolve) => {
      answer = resolve;
    });
    // Waits, then lets the request go on to the fake service
    const waitForTest = http.put(PERMISSIONS_PATH, async () => {
      await held;
    });
    server.use(waitForTest, ...savingRolePermissions(DOCTOR.id, [meRow(26)]));
    const { user } = await openPermissions(DOCTOR.id, 'DOCTOR');

    await addUsersRow(user, 2);
    await user.click(saveButton());

    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(box('URI pattern', 1)).toBeDisabled();
    expect(method(2)).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove row 1' })).toBeDisabled();
    expect(addRowButton()).toBeDisabled();
    expect(resyncButton()).toBeDisabled();

    answer();

    expect(await screen.findByText('✓ Saved and synced.')).toBeInTheDocument();
    expect(box('URI pattern', 1)).toBeEnabled();
    expect(resyncButton()).toBeEnabled();
  });

  test('502 then re-sync', async () => {
    server.use(...savingRolePermissionsSyncFails(DOCTOR.id, [meRow(26)]), roleSynced());
    const { user } = await openPermissions(DOCTOR.id, 'DOCTOR');

    await addUsersRow(user, 2);
    await user.click(saveButton());

    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent('Keycloak or gateway step failed');
    expect(banner).toHaveTextContent(
      `Permissions saved. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/${DOCTOR.id}/sync.`,
    );
    // The rows were saved, so the table starts from them: nothing unsaved
    expect(box('URI pattern', 2)).toHaveValue('/admin/v1/users');
    expect(saveButton()).toBeDisabled();

    await user.click(within(banner).getByRole('button', { name: 'Re-sync' }));

    expect(await screen.findByText('✓ Synced.')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('re-sync fails again', async () => {
    server.use(
      ...savingRolePermissionsSyncFails(DOCTOR.id, [meRow(26)]),
      roleSyncFailed(DOCTOR.id),
    );
    const { user } = await openPermissions(DOCTOR.id, 'DOCTOR');

    await addUsersRow(user, 2);
    await user.click(saveButton());
    const banner = await screen.findByRole('alert');
    await user.click(within(banner).getByRole('button', { name: 'Re-sync' }));

    expect(
      await screen.findByText(
        `Sync failed. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/${DOCTOR.id}/sync.`,
      ),
    ).toBeInTheDocument();
    expect(within(screen.getByRole('alert')).getByRole('button', { name: 'Re-sync' })).toBeEnabled();
  });

  test('me/menus row required', async () => {
    server.use(permissionsWithoutMeMenus());
    const { user } = await openPermissions(DOCTOR.id, 'DOCTOR');

    await addUsersRow(user, 2);
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }));
    await user.click(saveButton());

    expect(
      await screen.findByText(
        'Every role must keep GET /admin/v1/me/menus, or its users cannot load their sidebar. Add it back to the list and save again. Nothing was changed.',
      ),
    ).toBeInTheDocument();
    // The edits are still there to be fixed
    expect(box('URI pattern', 1)).toHaveValue('/admin/v1/users');
    expect(screen.queryByRole('textbox', { name: 'URI pattern, row 2' })).not.toBeInTheDocument();
    expect(saveButton()).toBeEnabled();
  });

  test('edits kept when the rows are read again', async () => {
    const recordedGet = recordRequests('get', PERMISSIONS_PATH);
    server.use(recordedGet.handler, permissionsWithoutMeMenus());
    const { user, queryClient } = await openPermissions(DOCTOR.id, 'DOCTOR');
    await addUsersRow(user, 2);
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }));
    await user.click(saveButton());
    await screen.findByText(/Every role must keep GET \/admin\/v1\/me\/menus/);

    // e.g. the network came back: the rows are read again from the server
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['role', DOCTOR.id, 'permissions'] });
      await screensUpdated();
    });

    expect(recordedGet.urls).toHaveLength(2);
    expect(box('URI pattern', 1)).toHaveValue('/admin/v1/users');
    expect(saveButton()).toBeEnabled();
  });

  test('re-sync tooltip with unsaved edits', async () => {
    server.use(roleSynced());
    const { user } = await openPermissions(DOCTOR.id, 'DOCTOR');
    expect(resyncButton()).not.toHaveAttribute('title');

    await user.type(box('Description', 1), 'Header and sidebar');

    expect(resyncButton()).toHaveAttribute(
      'title',
      'Syncs the saved permissions, not your unsaved edits.',
    );
    await user.click(resyncButton());
    expect(await screen.findByText('✓ Synced.')).toBeInTheDocument();
    // A sync saves nothing, so the edit is still there and still unsaved
    expect(box('Description', 1)).toHaveValue('Header and sidebar');
    expect(saveButton()).toBeEnabled();
  });

  test('no sync badge on open', async () => {
    await openPermissions(DOCTOR.id, 'DOCTOR');

    expect(screen.getByRole('button', { name: 'Re-sync' })).toBeEnabled();
    expect(screen.queryByText(/✓/)).not.toBeInTheDocument();
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  test('system role read only, re-sync allowed', async () => {
    const recordedPut = recordRequests('put', PERMISSIONS_PATH);
    server.use(recordedPut.handler, roleSynced());
    const { user } = await openPermissions(SUPER_ADMIN_ROLE.id, 'SUPER_ADMIN');

    expect(screen.getAllByRole('combobox')).toHaveLength(5);
    expect(method(5)).toHaveValue('DELETE');
    expect(box('URI pattern', 1)).toHaveValue('/admin/v1/**');
    expect(box('URI pattern', 1)).toBeDisabled();
    expect(method(1)).toBeDisabled();
    // A locked box can't be clicked into, so its whole text is in its tooltip
    expect(box('Description', 2)).toHaveAttribute('title', 'Create admin resources');
    expect(box('Category', 2)).toHaveAttribute('title', 'Admin');
    expect(screen.queryByRole('button', { name: '+ Add row' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Remove row 1' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save permissions' })).not.toBeInTheDocument();

    await user.click(resyncButton());

    expect(await screen.findByText('✓ Synced.')).toBeInTheDocument();
    expect(recordedPut.urls).toHaveLength(0);
  });
});
