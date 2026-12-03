import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import type { Permission } from '../../api/types';
import { meRow } from '../../test/handlers/rolePermissions';
import { renderWithProviders } from '../../test/renderWithProviders';
import { PermissionsTable } from './PermissionsTable';

const USERS_ROW: Permission = {
  id: 27,
  httpMethod: 'GET',
  uriPattern: '/admin/v1/users',
  description: 'List users',
  resourceCategory: 'Users',
};

const LOADED: Permission[] = [meRow(26), USERS_ROW];

function drawTable(loaded: Permission[] = LOADED) {
  const user = userEvent.setup();
  const onSave = vi.fn();
  renderWithProviders(<PermissionsTable loaded={loaded} onSave={onSave} onEdit={() => {}} />);
  return { user, onSave };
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
    expect(
      screen.getByText(
        'Every role must keep a GET row that opens /admin/v1/me/menus, e.g. GET /admin/v1/me/** (new roles get this automatically).',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/\* matches one part of a path/)).toBeInTheDocument();
  });

  test('marks duplicate', async () => {
    const { user } = drawTable();

    await user.click(screen.getByRole('button', { name: '+ Add row' }));
    await user.type(box('URI pattern', 3), '/admin/v1/me/**');

    expect(screen.getAllByText('Duplicate of row 1: only the first is saved.')).toHaveLength(1);
    expect(box('URI pattern', 3)).toHaveAccessibleDescription(
      'Duplicate of row 1: only the first is saved.',
    );
    expect(box('URI pattern', 1)).not.toHaveAccessibleDescription();
  });

  test('unchanged and reordered keep save disabled', async () => {
    const { user } = drawTable();
    expect(saveButton()).toBeDisabled();

    // Row 1 removed and typed again at the bottom: the same list in another order
    await user.click(screen.getByRole('button', { name: 'Remove row 1' }));
    expect(saveButton()).toBeEnabled();
    await user.click(screen.getByRole('button', { name: '+ Add row' }));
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

    await user.click(screen.getByRole('button', { name: '+ Add row' }));
    await user.type(box('URI pattern', 3), '/admin/v1/users');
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

    await user.click(screen.getByRole('button', { name: '+ Add row' }));
    await user.type(box('URI pattern', 3), 'admin/x');
    await user.click(saveButton());

    expect(await screen.findByText('Must start with /.')).toBeInTheDocument();
    expect(box('URI pattern', 3)).toHaveAttribute('aria-invalid', 'true');
    expect(onSave).not.toHaveBeenCalled();
  });

  test('sends cleaned rows', async () => {
    const { user, onSave } = drawTable();

    await user.click(screen.getByRole('button', { name: '+ Add row' }));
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
