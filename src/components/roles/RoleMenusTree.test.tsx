import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { App } from '../../App';
import {
  COMPLIANCE,
  DASHBOARD,
  PATIENT_DETAIL,
  PATIENTS,
} from '../../test/handlers/menus';
import { roleMenusUnknownIds, savingRoleMenus } from '../../test/handlers/roleMenus';
import { DOCTOR } from '../../test/handlers/roles';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';

function box(name: string) {
  return screen.getByRole('checkbox', { name: name });
}

function saveButton() {
  return screen.getByRole('button', { name: 'Save menus' });
}

async function openDoctorMenus() {
  const user = userEvent.setup();
  renderWithProviders(<App />, `/roles/${DOCTOR.id}`);
  await screen.findByRole('heading', { name: 'Menus for DOCTOR' });
  return user;
}

describe('RoleMenusTree', () => {
  test('builds tree with ticks and inactive marks', async () => {
    const user = await openDoctorMenus();

    expect(box('Dashboard')).toBeChecked();
    expect(box('Patients')).toBeChecked();
    expect(box('Compliance')).not.toBeChecked();
    expect(box('Patient detail')).not.toBeChecked();

    // A detail sits inside its nav's item
    const complianceItem = box('Compliance').closest('li') as HTMLElement;
    expect(within(complianceItem).getByRole('checkbox', { name: 'Protocol analytics' })).toBeInTheDocument();
    expect(within(complianceItem).getByText('(DETAIL)')).toBeInTheDocument();

    const eventsItem = box('Events').closest('li') as HTMLElement;
    expect(within(eventsItem).getByText('(inactive)')).toHaveAttribute(
      'title',
      'Hidden from every sidebar while inactive.',
    );
    await user.click(box('Events'));
    expect(box('Events')).toBeChecked();
  });

  test('detail without parent warns and saves', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id/menus');
    server.use(recorded.handler, ...savingRoleMenus(DOCTOR.id, [DASHBOARD, PATIENTS]));
    const user = await openDoctorMenus();

    await user.click(box('Patients'));
    await user.click(box('Patient detail'));

    expect(
      screen.getByText(
        'Patient detail is ticked without Patients. Users get it only if another of their roles gives Patients.',
      ),
    ).toBeInTheDocument();
    await user.click(saveButton());

    expect(
      await screen.findByText(
        "Saved, with 1 warning: DETAIL 'patient-detail' given without its parent 'patients'; users get it only if another of their roles gives 'patients'.",
      ),
    ).toBeInTheDocument();
    expect(recorded.bodies).toEqual([{ menuIds: [DASHBOARD.id, PATIENT_DETAIL.id] }]);
    // The saved set is the new starting point
    expect(box('Patients')).not.toBeChecked();
    expect(box('Patient detail')).toBeChecked();
    expect(saveButton()).toBeDisabled();
  });

  test('save disabled when unchanged', async () => {
    const user = await openDoctorMenus();

    expect(saveButton()).toBeDisabled();
    await user.click(box('Dashboard'));
    expect(saveButton()).toBeEnabled();
    await user.click(box('Dashboard'));
    expect(saveButton()).toBeDisabled();
  });

  test('sends the full set', async () => {
    const recorded = recordRequests('put', '*/admin/v1/roles/:id/menus');
    server.use(recorded.handler, ...savingRoleMenus(DOCTOR.id, [DASHBOARD, PATIENTS]));
    const user = await openDoctorMenus();

    await user.click(box('Compliance'));
    await user.click(saveButton());

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies).toEqual([{ menuIds: [DASHBOARD.id, COMPLIANCE.id, PATIENTS.id] }]);
  });

  test('unknown menu: message and reload', async () => {
    const menuReads = recordRequests('get', '*/admin/v1/menus');
    server.use(menuReads.handler, roleMenusUnknownIds([COMPLIANCE.id]));
    const user = await openDoctorMenus();

    await user.click(box('Compliance'));
    await user.click(saveButton());

    expect(
      await screen.findByText(`Unknown menu id(s): ${COMPLIANCE.id}. Nothing was changed.`),
    ).toBeInTheDocument();
    expect(box('Compliance')).not.toBeChecked();
    expect(saveButton()).toBeDisabled();
    expect(menuReads.urls).toHaveLength(2);
  });
});
