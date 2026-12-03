import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { DOCTOR, roleUpdated, roleUpdateRefusedAsSystem } from '../../test/handlers/roles';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { RoleDetailsForm } from './RoleDetailsForm';

const WITH_DESCRIPTION = { ...DOCTOR, description: 'Treats patients' };

function saveButton() {
  return screen.getByRole('button', { name: 'Save details' });
}

describe('RoleDetailsForm', () => {
  test('saves display name', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id');
    server.use(recorded.handler, roleUpdated(WITH_DESCRIPTION));
    const user = userEvent.setup();
    renderWithProviders(<RoleDetailsForm role={WITH_DESCRIPTION} />);

    await user.clear(screen.getByLabelText('Display name'));
    await user.type(screen.getByLabelText('Display name'), 'Medical doctor');
    await user.click(saveButton());

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/roles/${DOCTOR.id}`);
    expect(recorded.bodies).toEqual([
      { displayName: 'Medical doctor', description: 'Treats patients' },
    ]);
    expect(screen.getByLabelText('Display name')).toHaveValue('Medical doctor');
    expect(saveButton()).toBeDisabled();
  });

  test('save disabled when unchanged', async () => {
    const user = userEvent.setup();
    renderWithProviders(<RoleDetailsForm role={DOCTOR} />);

    expect(saveButton()).toBeDisabled();

    await user.type(screen.getByLabelText('Display name'), 's');
    expect(saveButton()).toBeEnabled();

    await user.type(screen.getByLabelText('Display name'), '{Backspace}');
    expect(saveButton()).toBeDisabled();
  });

  test('empty description clears it', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id');
    server.use(recorded.handler, roleUpdated(WITH_DESCRIPTION));
    const user = userEvent.setup();
    renderWithProviders(<RoleDetailsForm role={WITH_DESCRIPTION} />);

    await user.clear(screen.getByLabelText('Description'));
    await user.click(saveButton());

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies).toEqual([{ displayName: 'Doctor', description: null }]);
  });

  test('blank display name is not sent', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id');
    server.use(recorded.handler);
    const user = userEvent.setup();
    renderWithProviders(<RoleDetailsForm role={DOCTOR} />);

    await user.clear(screen.getByLabelText('Display name'));
    await user.click(saveButton());

    expect(await screen.findByText('Display name is required.')).toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
  });

  test('409 shows in the box', async () => {
    server.use(roleUpdateRefusedAsSystem('DOCTOR'));
    const user = userEvent.setup();
    renderWithProviders(<RoleDetailsForm role={DOCTOR} />);

    await user.type(screen.getByLabelText('Display name'), 's');
    await user.click(saveButton());

    expect(
      await screen.findByText("'DOCTOR' is a system role and can't be changed or deleted."),
    ).toBeInTheDocument();
    expect(screen.queryByText('Saved.')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Display name')).toHaveValue('Doctors');
  });
});
