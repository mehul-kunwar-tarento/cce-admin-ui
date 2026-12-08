import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { RequestHandler } from 'msw';
import { expect } from 'vitest';
import type { MenuItem } from '../api/types';
import { App } from '../App';
import { MenusPage } from '../pages/MenusPage';
import { savingMenus, SEED_MENUS } from './handlers/menus';
import { renderWithProviders } from './renderWithProviders';
import { server } from './server';

// The seed with one menu replaced
export function seedWith(changed: MenuItem): MenuItem[] {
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

// The catalog page over menus whose saves really happen. Recorders must come before the handlers
// that answer, so they are passed in here. The whole app is drawn when a test leaves the page.
export async function openMenus(
  menus: MenuItem[],
  recorders: RequestHandler[] = [],
  wholeApp = false,
) {
  server.use(...recorders, ...savingMenus(menus));
  const user = userEvent.setup();
  let rendered;
  if (wholeApp) {
    rendered = renderWithProviders(<App />, '/menus');
  } else {
    rendered = renderWithProviders(<MenusPage />, '/menus');
  }
  expect(await screen.findByRole('table')).toBeInTheDocument();
  return { user: user, queryClient: rendered.queryClient, router: rendered.router };
}

// The label a row starts with (a DETAIL's cell may also hold the "hidden while" note)
function labelOf(row: HTMLElement): string {
  return within(row).getAllByRole('cell')[0].firstChild?.textContent ?? '';
}

function bodyRows(): HTMLElement[] {
  const rows = within(screen.getByRole('table')).getAllByRole('row');
  return rows.slice(1);
}

export function labelsInOrder(): string[] {
  const labels: string[] = [];
  for (const row of bodyRows()) {
    labels.push(labelOf(row));
  }
  return labels;
}

export function rowOf(label: string): HTMLElement {
  for (const row of bodyRows()) {
    if (labelOf(row) === label) {
      return row;
    }
  }
  throw new Error(`No row ${label}`);
}

// Columns: label, key, path, icon, type, order, active
export function cellOf(label: string, column: number): string {
  return within(rowOf(label)).getAllByRole('cell')[column].textContent ?? '';
}

export function button(name: string) {
  return screen.getByRole('button', { name: name });
}
