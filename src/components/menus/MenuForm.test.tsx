import { act, screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { updateMenu } from '../../api/menus';
import {
  duplicateKeyText,
  hasDetailsText,
  SEED_COMPLIANCE,
  SEED_DASHBOARD,
  SEED_EXPORTS,
  SEED_MENUS,
} from '../../test/handlers/menus';
import { button, labelsInOrder, openMenus } from '../../test/menuPage';
import { recordRequests } from '../../test/recordRequests';
import { screensUpdated } from '../../test/screensUpdated';
import { requestOf } from './menuItems';

const KEY_RULE = 'Use lowercase letters, digits and -, starting with a letter.';
const UNSAVED = 'You have unsaved changes on the menu form. Leave without saving?';
const NAV_LABELS = [
  'Dashboard',
  'Compliance',
  'Facilities',
  'Practitioners',
  'Deviations',
  'Patients',
  'Intelligence',
  'Events',
  'Ingestion',
  'Exports',
];

function box(label: string) {
  return screen.getByLabelText(label);
}

function formHeading() {
  return screen.queryByRole('heading', { level: 2 });
}

function optionsOf(select: HTMLElement): string[] {
  const texts: string[] = [];
  for (const option of within(select).getAllByRole('option')) {
    texts.push(option.textContent ?? '');
  }
  return texts;
}

describe('MenuForm', () => {
  test('adds nav', async () => {
    const recorded = recordRequests('post', '*/admin/v1/menus');
    const { user } = await openMenus(SEED_MENUS, [recorded.handler]);

    await user.click(button('+ Add menu'));
    expect(formHeading()).toHaveTextContent('Add menu');
    await user.type(box('Key *'), 'Reports');
    expect(box('Key *')).toHaveValue('reports');
    await user.type(box('Label *'), 'Reports');
    await user.type(box('Path *'), '/reports');
    expect(box('Order *')).toHaveValue(110);
    expect(box('Active')).toBeChecked();
    await user.click(button('Save menu'));

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies).toEqual([
      {
        key: 'reports',
        label: 'Reports',
        path: '/reports',
        type: 'NAV',
        parentId: null,
        icon: null,
        sortOrder: 110,
        isActive: true,
      },
    ]);
    expect(formHeading()).not.toBeInTheDocument();
    const labels = labelsInOrder();
    expect(labels[labels.length - 1]).toBe('Reports');
  });

  test('detail needs a nav parent', async () => {
    const recorded = recordRequests('post', '*/admin/v1/menus');
    const { user } = await openMenus(SEED_MENUS, [recorded.handler]);

    await user.click(button('+ Add menu'));
    expect(screen.queryByLabelText('Parent *')).not.toBeInTheDocument();
    await user.type(box('Key *'), 'protocol-summary');
    await user.type(box('Label *'), 'Protocol summary');
    await user.type(box('Path *'), '/compliance/summary');
    await user.click(screen.getByRole('radio', { name: 'DETAIL' }));

    expect(optionsOf(box('Parent *'))).toEqual(['Pick a NAV menu', ...NAV_LABELS]);
    await user.click(button('Save menu'));
    expect(screen.getByText('Pick the NAV menu this DETAIL sits under.')).toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);

    await user.selectOptions(box('Parent *'), 'Compliance');
    expect(box('Order *')).toHaveValue(22);
    await user.click(button('Save menu'));

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies).toEqual([
      {
        key: 'protocol-summary',
        label: 'Protocol summary',
        path: '/compliance/summary',
        type: 'DETAIL',
        parentId: SEED_COMPLIANCE.id,
        icon: null,
        sortOrder: 22,
        isActive: true,
      },
    ]);
  });

  test('order follows the parent until typed', async () => {
    const { user } = await openMenus(SEED_MENUS);

    await user.click(button('+ Add menu'));
    await user.click(screen.getByRole('radio', { name: 'DETAIL' }));
    await user.selectOptions(box('Parent *'), 'Patients');
    expect(box('Order *')).toHaveValue(62);

    await user.clear(box('Order *'));
    await user.type(box('Order *'), '65');
    await user.selectOptions(box('Parent *'), 'Compliance');

    expect(box('Order *')).toHaveValue(65);
  });

  test('back to NAV sends no parent', async () => {
    const recorded = recordRequests('post', '*/admin/v1/menus');
    const { user } = await openMenus(SEED_MENUS, [recorded.handler]);

    await user.click(button('+ Add menu'));
    await user.type(box('Key *'), 'reports');
    await user.type(box('Label *'), 'Reports');
    await user.type(box('Path *'), '/reports');
    await user.click(screen.getByRole('radio', { name: 'DETAIL' }));
    await user.selectOptions(box('Parent *'), 'Compliance');
    expect(box('Order *')).toHaveValue(22);
    await user.click(screen.getByRole('radio', { name: 'NAV' }));

    expect(screen.queryByLabelText('Parent *')).not.toBeInTheDocument();
    expect(box('Order *')).toHaveValue(110);
    await user.click(button('Save menu'));

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.bodies).toEqual([
      {
        key: 'reports',
        label: 'Reports',
        path: '/reports',
        type: 'NAV',
        parentId: null,
        icon: null,
        sortOrder: 110,
        isActive: true,
      },
    ]);
  });

  test('invalid form not sent', async () => {
    const recorded = recordRequests('post', '*/admin/v1/menus');
    const { user } = await openMenus(SEED_MENUS, [recorded.handler]);

    await user.click(button('+ Add menu'));
    await user.type(box('Key *'), 'Reports_1');
    await user.type(box('Label *'), '   ');
    await user.click(box('Path *'));
    await user.paste(`/${'p'.repeat(512)}`);
    await user.clear(box('Order *'));
    await user.click(button('Save menu'));

    expect(box('Key *')).toHaveValue('reports_1');
    expect(screen.getByText(KEY_RULE)).toBeInTheDocument();
    expect(screen.getByText('Label is required.')).toBeInTheDocument();
    expect(screen.getByText('At most 512 characters.')).toBeInTheDocument();
    expect(screen.getByText('Enter a whole number.')).toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
  });

  test('duplicate key', async () => {
    const { user } = await openMenus(SEED_MENUS);

    await user.click(button('+ Add menu'));
    await user.type(box('Key *'), 'dashboard');
    await user.type(box('Label *'), 'Second dashboard');
    await user.type(box('Path *'), '/dashboard-2');
    await user.click(button('Save menu'));

    expect(await screen.findByText(duplicateKeyText('dashboard'))).toHaveAttribute(
      'id',
      'menu-key-error',
    );
    expect(formHeading()).toHaveTextContent('Add menu');
    expect(box('Label *')).toHaveValue('Second dashboard');
  });

  test('edit sends whole menu', async () => {
    const recorded = recordRequests('put', '*/admin/v1/menus/:id');
    const { user } = await openMenus(SEED_MENUS, [recorded.handler]);

    await user.click(button('Edit Exports'));

    expect(formHeading()).toHaveTextContent('Edit Exports');
    expect(screen.queryByLabelText('Key *')).not.toBeInTheDocument();
    expect(screen.getByText("(can't be changed)")).toBeInTheDocument();
    expect(box('Label *')).toHaveValue('Exports');
    expect(box('Icon')).toHaveValue('ArrowDownTrayIcon');
    expect(box('Order *')).toHaveValue(100);
    expect(button('Save menu')).toBeDisabled();

    await user.type(box('Label *'), 'x');
    expect(button('Save menu')).toBeEnabled();
    await user.type(box('Label *'), '{Backspace}');
    expect(button('Save menu')).toBeDisabled();

    await user.clear(box('Label *'));
    await user.type(box('Label *'), 'Data exports');
    await user.click(button('Save menu'));

    expect(await screen.findByText('Saved.')).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/menus/${SEED_EXPORTS.id}`);
    expect(recorded.bodies).toEqual([{ ...requestOf(SEED_EXPORTS), label: 'Data exports' }]);
    expect(formHeading()).not.toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Edit Data exports' })).toBeInTheDocument();
  });

  test('server rule shown', async () => {
    const { user } = await openMenus(SEED_MENUS);

    await user.click(button('Edit Compliance'));
    await user.click(screen.getByRole('radio', { name: 'DETAIL' }));
    expect(optionsOf(box('Parent *'))).not.toContain('Compliance');
    await user.selectOptions(box('Parent *'), 'Dashboard');
    await user.click(button('Save menu'));

    expect(await screen.findByText(hasDetailsText('compliance'))).toBeInTheDocument();
    expect(formHeading()).toHaveTextContent('Edit Compliance');
    expect(screen.getByRole('radio', { name: 'DETAIL' })).toBeChecked();
  });

  test('a refetch keeps what is typed', async () => {
    const { user, queryClient } = await openMenus(SEED_MENUS);

    await user.click(button('Edit Exports'));
    await user.clear(box('Label *'));
    await user.type(box('Label *'), 'Typed label');
    // Another admin renames Dashboard, and the tree is read again
    await updateMenu(SEED_DASHBOARD.id, { ...requestOf(SEED_DASHBOARD), label: 'Home' });
    await act(async () => {
      await queryClient.invalidateQueries({ queryKey: ['menus'] });
      await screensUpdated();
    });

    expect(labelsInOrder()[0]).toBe('Home');
    expect(box('Label *')).toHaveValue('Typed label');
    expect(button('Save menu')).toBeEnabled();
  });

  test('switching asks first', async () => {
    const { user } = await openMenus(SEED_MENUS);

    // Nothing changed yet: no question
    await user.click(button('Edit Exports'));
    await user.click(button('Edit Events'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(formHeading()).toHaveTextContent('Edit Events');

    await user.type(box('Label *'), ' feed');
    await user.click(button('Edit Dashboard'));
    expect(screen.getByRole('dialog')).toHaveTextContent(UNSAVED);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stay' }));
    expect(formHeading()).toHaveTextContent('Edit Events');
    expect(box('Label *')).toHaveValue('Events feed');

    await user.click(button('+ Add menu'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Leave' }));
    expect(formHeading()).toHaveTextContent('Add menu');
    expect(box('Label *')).toHaveValue('');
  });

  test("open menu's row buttons are off", async () => {
    const { user } = await openMenus(SEED_MENUS);

    await user.click(button('Edit Exports'));

    expect(button('Edit Exports')).toBeDisabled();
    expect(button('Deactivate Exports')).toBeDisabled();
    expect(button('Deactivate Exports').parentElement).toHaveAttribute(
      'title',
      'Close the form first',
    );
    expect(button('Deactivate Dashboard')).toBeEnabled();
    expect(button('Deactivate Dashboard').parentElement).not.toHaveAttribute('title');
  });

  test('leaving the page asks first', async () => {
    const { user, router } = await openMenus(SEED_MENUS, [], true);

    await user.click(button('Edit Exports'));
    await user.type(box('Label *'), '!');
    await user.click(screen.getByRole('link', { name: 'Users' }));

    expect(screen.getByRole('dialog')).toHaveTextContent(UNSAVED);
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stay' }));
    expect(router.state.location.pathname).toBe('/menus');
    expect(box('Label *')).toHaveValue('Exports!');
  });

  test('cancel closes', async () => {
    const recorded = recordRequests('post', '*/admin/v1/menus');
    const { user } = await openMenus(SEED_MENUS, [recorded.handler]);

    await user.click(button('+ Add menu'));
    await user.type(box('Key *'), 'reports');
    await user.click(button('Cancel'));

    expect(formHeading()).not.toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
  });
});
