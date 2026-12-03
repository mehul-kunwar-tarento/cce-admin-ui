import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { App } from '../App';
import type { Role } from '../api/types';
import {
  manyRoles,
  ROLES,
  roleCreated,
  rolesForbiddenByGateway,
  servedRoles,
} from '../test/handlers/roles';
import { renderWithProviders } from '../test/renderWithProviders';
import { server } from '../test/server';
import { RolesPage } from './RolesPage';

function rowOf(name: string) {
  const cell = screen.getByText(name, { selector: 'td' });
  return cell.closest('tr') as HTMLElement;
}

describe('RolesPage', () => {
  test('lists roles with lock on system role', async () => {
    renderWithProviders(<RolesPage />, '/roles');

    expect(await screen.findByText('DOCTOR')).toBeInTheDocument();
    const superAdmin = rowOf('SUPER_ADMIN');
    expect(within(superAdmin).getByRole('img', { name: 'System role' })).toBeInTheDocument();
    expect(within(superAdmin).getByText('Super admin')).toBeInTheDocument();
    expect(within(superAdmin).getByText('Full access to the admin console')).toBeInTheDocument();

    const doctor = rowOf('DOCTOR');
    expect(within(doctor).queryByRole('img', { name: 'System role' })).not.toBeInTheDocument();
    expect(within(doctor).getByText('—')).toBeInTheDocument();
    expect(within(doctor).getByRole('link', { name: 'Open DOCTOR' })).toHaveAttribute(
      'href',
      `/roles/${ROLES[0].id}`,
    );
  });

  test('open goes to the role page', async () => {
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, '/roles');

    await user.click(await screen.findByRole('link', { name: 'Open DOCTOR' }));

    expect(await screen.findByRole('heading', { name: 'DOCTOR' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(`/roles/${ROLES[0].id}`);
  });

  test('second page', async () => {
    server.use(...servedRoles(manyRoles(25)));
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />, '/roles');

    expect(await screen.findByText('ROLE_020')).toBeInTheDocument();
    expect(screen.queryByText('ROLE_021')).not.toBeInTheDocument();
    expect(screen.getByText('Page 1 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '‹ Prev' })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: 'Next ›' }));

    expect(await screen.findByText('ROLE_021')).toBeInTheDocument();
    expect(screen.queryByText('ROLE_020')).not.toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next ›' })).toBeDisabled();
  });

  test('page from the address', async () => {
    server.use(...servedRoles(manyRoles(25)));
    renderWithProviders(<RolesPage />, '/roles?page=2');

    expect(await screen.findByText('ROLE_025')).toBeInTheDocument();
    expect(screen.getByText('Page 2 of 2')).toBeInTheDocument();
  });

  test('new role shows in the list', async () => {
    const roles: Role[] = [...ROLES];
    server.use(...servedRoles(roles), roleCreated(roles));
    const user = userEvent.setup();
    renderWithProviders(<RolesPage />, '/roles');
    expect(await screen.findByText('DOCTOR')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Name'), 'nurse_lead');
    await user.type(screen.getByLabelText('Display name'), 'Nurse lead');
    await user.click(screen.getByRole('button', { name: 'Create role' }));

    expect(await screen.findByText('Role NURSE_LEAD created.')).toBeInTheDocument();
    expect(await screen.findByText('NURSE_LEAD', { selector: 'td' })).toBeInTheDocument();
  });

  test('403 inline', async () => {
    server.use(rolesForbiddenByGateway());
    const user = userEvent.setup();
    renderWithProviders(<App />, '/roles');

    expect(
      await screen.findByText(
        "You don't have permission to view roles. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Roles' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Users' }));
    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
  });
});
