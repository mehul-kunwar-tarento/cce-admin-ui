import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { App } from '../App';
import { DOCTOR, SUPER_ADMIN_ROLE } from '../test/handlers/roles';
import { recordRequests } from '../test/recordRequests';
import { renderWithProviders } from '../test/renderWithProviders';
import { server } from '../test/server';

// A well-formed id that no role has; the server answers 404 only for those
const UNKNOWN_ID = '00000000-0000-4000-8000-000000000000';

// The tab links, not the sidebar's Menus link
function tab(name: string) {
  return within(screen.getByRole('navigation', { name: 'Role tabs' })).getByRole('link', {
    name: name,
  });
}

describe('RoleDetailPage', () => {
  test('shows the role with tabs', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, `/roles/${DOCTOR.id}`);

    expect(await screen.findByRole('heading', { name: 'DOCTOR' })).toBeInTheDocument();
    expect(screen.getByLabelText('Display name')).toHaveValue('Doctor');
    expect(tab('Menus')).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('heading', { name: 'Delete role' })).toBeInTheDocument();

    await user.click(tab('Permissions'));

    expect(router.state.location.pathname).toBe(`/roles/${DOCTOR.id}/permissions`);
    expect(tab('Permissions')).toHaveAttribute('aria-current', 'page');
    expect(tab('Menus')).not.toHaveAttribute('aria-current');
  });

  test('system role is read only', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id');
    const recordedMenus = recordRequests('put', '*/admin/v1/roles/:id/menus');
    server.use(recorded.handler, recordedMenus.handler);
    const user = userEvent.setup();
    renderWithProviders(<App />, `/roles/${SUPER_ADMIN_ROLE.id}`);

    expect(
      await screen.findByText("System role: it can't be changed or deleted."),
    ).toBeInTheDocument();
    const displayName = screen.getByLabelText('Display name');
    expect(displayName).toHaveAttribute('readonly');
    expect(screen.getByLabelText('Description')).toHaveAttribute('readonly');
    await user.type(displayName, 'x{Enter}');
    expect(displayName).toHaveValue('Super admin');

    expect(screen.queryByRole('button', { name: 'Save details' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Delete role' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete role' })).not.toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);

    // Menus tab: every box disabled and unticked, with the note, and no Save
    expect(
      await screen.findByText(
        "System role: its menus can't be changed. SUPER_ADMIN has no insights-ui menus on purpose; give the person a second role for those.",
      ),
    ).toBeInTheDocument();
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(6);
    for (const box of boxes) {
      expect(box).toBeDisabled();
      expect(box).not.toBeChecked();
    }
    await user.click(boxes[0]);
    expect(boxes[0]).not.toBeChecked();
    expect(screen.queryByRole('button', { name: 'Save menus' })).not.toBeInTheDocument();
    expect(recordedMenus.urls).toHaveLength(0);
  });

  test('asks before leaving with unsaved changes', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, `/roles/${DOCTOR.id}`);
    await user.click(await screen.findByRole('checkbox', { name: 'Compliance' }));

    await user.click(tab('Permissions'));

    const question = screen.getByRole('dialog', { name: 'Unsaved changes' });
    expect(question).toHaveAccessibleDescription(
      'You have unsaved changes on Menus. Leave without saving?',
    );
    await user.click(within(question).getByRole('button', { name: 'Stay' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/roles/${DOCTOR.id}`);
    expect(screen.getByRole('checkbox', { name: 'Compliance' })).toBeChecked();

    await user.click(screen.getByRole('link', { name: 'Users' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Unsaved changes' })).getByRole('button', {
        name: 'Leave',
      }),
    );

    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/users');
  });

  test('asks before leaving the Permissions tab with unsaved edits', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, `/roles/${DOCTOR.id}/permissions`);
    const description = await screen.findByRole('textbox', { name: 'Description, row 1' });
    await user.type(description, 'Header and sidebar');

    await user.click(tab('Menus'));

    const question = screen.getByRole('dialog', { name: 'Unsaved changes' });
    expect(question).toHaveAccessibleDescription(
      'You have unsaved changes on Permissions. Leave without saving?',
    );
    await user.click(within(question).getByRole('button', { name: 'Stay' }));

    expect(router.state.location.pathname).toBe(`/roles/${DOCTOR.id}/permissions`);
    expect(screen.getByRole('textbox', { name: 'Description, row 1' })).toHaveValue(
      'Header and sidebar',
    );
  });

  test('no question without changes', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, `/roles/${DOCTOR.id}`);
    await screen.findByRole('checkbox', { name: 'Compliance' });

    await user.click(tab('Permissions'));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/roles/${DOCTOR.id}/permissions`);
  });

  test('unknown id', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, `/roles/${UNKNOWN_ID}`);

    expect(await screen.findByText(`No role with id ${UNKNOWN_ID}.`)).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: '← Roles' }));
    expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument();
  });
});
