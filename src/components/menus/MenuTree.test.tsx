import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http } from 'msw';
import type { RequestHandler } from 'msw';
import { describe, expect, test } from 'vitest';
import { updateMenu } from '../../api/menus';
import type { MenuItem } from '../../api/types';
import { MenusPage } from '../../pages/MenusPage';
import { gatewayForbidden } from '../../test/handlers/answers';
import {
  savingMenus,
  SEED_COMPLIANCE,
  SEED_EVENTS,
  SEED_EXPORTS,
  SEED_MENUS,
} from '../../test/handlers/menus';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { requestOf } from './menuItems';

const EXPORTS_QUESTION =
  'Deactivate Exports? It disappears from the insights-ui sidebar of every role that has it. Role settings are kept; you can activate it again.';

// The seed with one menu replaced
function seedWith(changed: MenuItem): MenuItem[] {
  const menus: MenuItem[] = [];
  for (const menu of SEED_MENUS) {
    if (menu.id === changed.id) {
      menus.push(changed);
    } else {
      menus.push(menu);
    }
  }
  return menus;
}

// The catalog page over menus whose saves really happen. A recorder must come before the
// handlers that answer, so it is passed in here.
async function openMenus(menus: MenuItem[], recorder?: RequestHandler) {
  const handlers: RequestHandler[] = [];
  if (recorder !== undefined) {
    handlers.push(recorder);
  }
  server.use(...handlers, ...savingMenus(menus));
  const user = userEvent.setup();
  renderWithProviders(<MenusPage />, '/menus');
  expect(await screen.findByRole('table')).toBeInTheDocument();
  return user;
}

// The label a row starts with (a DETAIL's cell may also hold the "hidden while" note)
function labelOf(row: HTMLElement): string {
  return within(row).getAllByRole('cell')[0].firstChild?.textContent ?? '';
}

function bodyRows(): HTMLElement[] {
  const rows = screen.getAllByRole('row');
  return rows.slice(1);
}

function labelsInOrder(): string[] {
  const labels: string[] = [];
  for (const row of bodyRows()) {
    labels.push(labelOf(row));
  }
  return labels;
}

function rowOf(label: string): HTMLElement {
  for (const row of bodyRows()) {
    if (labelOf(row) === label) {
      return row;
    }
  }
  throw new Error(`No row ${label}`);
}

// Columns: label, key, path, icon, type, order, active
function cellOf(label: string, column: number): string {
  return within(rowOf(label)).getAllByRole('cell')[column].textContent ?? '';
}

function button(name: string) {
  return screen.getByRole('button', { name: name });
}

describe('MenuTree', () => {
  test('tree with details and inactive', async () => {
    await openMenus(seedWith({ ...SEED_EVENTS, isActive: false }));

    expect(labelsInOrder()).toEqual([
      'Dashboard',
      'Compliance',
      'Protocol analytics',
      'Facilities',
      'Practitioners',
      'Deviations',
      'Patients',
      'Patient detail',
      'Intelligence',
      'Events',
      'Ingestion',
      'Exports',
    ]);
    expect(cellOf('Protocol analytics', 4)).toBe('DETAIL');
    expect(cellOf('Patient detail', 4)).toBe('DETAIL');
    expect(cellOf('Compliance', 4)).toBe('NAV');
    expect(cellOf('Protocol analytics', 1)).toBe('protocol-detail');
    expect(cellOf('Protocol analytics', 2)).toBe('/compliance/protocols/:id');
    expect(cellOf('Protocol analytics', 3)).toBe('—');
    expect(cellOf('Dashboard', 3)).toBe('ChartBarIcon');
    expect(cellOf('Protocol analytics', 5)).toBe('21');
    expect(cellOf('Events', 6)).toBe('Inactive');
    expect(rowOf('Events')).toHaveClass('text-gray-400');
    expect(button('Activate Events')).toBeEnabled();
    expect(cellOf('Exports', 6)).toBe('Active');
    expect(rowOf('Exports')).not.toHaveClass('text-gray-400');
    expect(button('Deactivate Exports')).toBeEnabled();
  });

  test('deactivate with confirm', async () => {
    const recorded = recordRequests('put', '*/admin/v1/menus/:id');
    const user = await openMenus(SEED_MENUS, recorded.handler);

    await user.click(button('Deactivate Exports'));

    const dialog = screen.getByRole('dialog', { name: 'Deactivate menu' });
    expect(dialog).toHaveTextContent(EXPORTS_QUESTION);
    expect(recorded.urls).toHaveLength(0);

    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText('Exports deactivated.')).toBeInTheDocument();
    expect(recorded.urls[0].pathname).toBe(`/admin/v1/menus/${SEED_EXPORTS.id}`);
    expect(recorded.bodies).toEqual([{ ...requestOf(SEED_EXPORTS), isActive: false }]);
    await waitFor(() => expect(cellOf('Exports', 6)).toBe('Inactive'));
    expect(rowOf('Exports')).toHaveClass('text-gray-400');
    expect(button('Activate Exports')).toBeEnabled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  test('cancel sends nothing', async () => {
    const recorded = recordRequests('put', '*/admin/v1/menus/:id');
    const user = await openMenus(SEED_MENUS, recorded.handler);

    await user.click(button('Deactivate Exports'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recorded.urls).toHaveLength(0);
    expect(cellOf('Exports', 6)).toBe('Active');
  });

  test('activate', async () => {
    const recorded = recordRequests('put', '*/admin/v1/menus/:id');
    const inactiveExports = { ...SEED_EXPORTS, isActive: false };
    const user = await openMenus(seedWith(inactiveExports), recorded.handler);

    await user.click(button('Activate Exports'));

    expect(await screen.findByText('Exports activated.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(recorded.bodies).toEqual([{ ...requestOf(SEED_EXPORTS), isActive: true }]);
    await waitFor(() => expect(cellOf('Exports', 6)).toBe('Active'));
    expect(button('Deactivate Exports')).toBeEnabled();
  });

  test('a NAV with DETAILs is asked with its DETAILs', async () => {
    const user = await openMenus(SEED_MENUS);

    await user.click(button('Deactivate Compliance'));

    expect(screen.getByRole('dialog')).toHaveTextContent(
      'Deactivate Compliance? It disappears from the insights-ui sidebar of every role that has it, and its DETAIL menus too. Role settings are kept; you can activate it again.',
    );
  });

  test('reads the menu again before sending', async () => {
    const recorded = recordRequests('put', '*/admin/v1/menus/:id');
    const user = await openMenus(SEED_MENUS, recorded.handler);
    // Another admin renames Exports after this page has loaded
    const renamed = { ...requestOf(SEED_EXPORTS), label: 'Data exports' };
    await updateMenu(SEED_EXPORTS.id, renamed);

    await user.click(button('Deactivate Exports'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }));

    expect(await screen.findByText('Data exports deactivated.')).toBeInTheDocument();
    expect(recorded.bodies[1]).toEqual({ ...renamed, isActive: false });
  });

  test('a DETAIL under an inactive NAV says it is hidden', async () => {
    await openMenus(seedWith({ ...SEED_COMPLIANCE, isActive: false }));

    expect(cellOf('Protocol analytics', 6)).toBe('Active');
    expect(rowOf('Protocol analytics')).not.toHaveClass('text-gray-400');
    expect(within(rowOf('Protocol analytics')).getByText('hidden while Compliance is inactive')).toBeInTheDocument();
    expect(within(rowOf('Patient detail')).queryByText(/hidden while/)).not.toBeInTheDocument();
  });

  test('refused save shown above the table', async () => {
    const user = await openMenus(SEED_MENUS);
    server.use(
      http.put('*/admin/v1/menus/:id', () => {
        return gatewayForbidden();
      }),
    );

    await user.click(button('Deactivate Exports'));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Deactivate' }));

    expect(
      await screen.findByText(
        "You don't have permission to change menus. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Exports:')).toBeInTheDocument();
    expect(cellOf('Exports', 6)).toBe('Active');
    expect(button('Deactivate Exports')).toBeEnabled();
  });
});
