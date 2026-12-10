import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { UsersPage } from '../../pages/UsersPage';
import { DOCTOR, rolesForbiddenByGateway } from '../../test/handlers/roles';
import { manyUsers, servedUsers, USERS } from '../../test/handlers/users';
import { recordRequests } from '../../test/recordRequests';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';

// The users page at the given address, noting every list request it makes
async function openUsers(address: string) {
  const recorded = recordRequests('get', '*/admin/v1/users');
  server.use(recorded.handler);
  const user = userEvent.setup();
  const { router } = renderWithProviders(<UsersPage />, address);
  await waitFor(() => expect(recorded.urls.length).toBeGreaterThan(0));

  // The query values of the latest list request
  function lastSent(): URLSearchParams {
    return recorded.urls[recorded.urls.length - 1].searchParams;
  }

  return { user, router, recorded, lastSent };
}

function searchBox() {
  return screen.getByRole('searchbox', { name: 'Search' });
}

function statusBox() {
  return screen.getByRole('combobox', { name: 'Status' });
}

function roleBox() {
  return screen.getByRole('combobox', { name: 'Role' });
}

function facilityBox() {
  return screen.getByRole('textbox', { name: 'Facility scope (exact)' });
}

function searchButton() {
  return screen.getByRole('button', { name: 'Search' });
}

describe('UserFilters', () => {
  test('search', async () => {
    const { user, router, recorded, lastSent } = await openUsers('/users');
    expect(await screen.findByText('superadmin')).toBeInTheDocument();

    await user.type(searchBox(), 'ALI');
    // Typing alone asks nothing
    expect(recorded.urls).toHaveLength(1);
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.queryByText('superadmin')).not.toBeInTheDocument());
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(lastSent().get('q')).toBe('ALI');
    expect(router.state.location.search).toBe('?q=ALI');
  });

  test('status', async () => {
    const { user, router, lastSent } = await openUsers('/users');

    await user.selectOptions(statusBox(), 'INACTIVE');

    expect(await screen.findByText('No users match these filters.')).toBeInTheDocument();
    expect(lastSent().get('status')).toBe('INACTIVE');
    expect(router.state.location.search).toBe('?status=INACTIVE');
  });

  test('role', async () => {
    const { user, router, lastSent } = await openUsers('/users');
    await screen.findByRole('option', { name: 'DOCTOR' });

    await user.selectOptions(roleBox(), 'DOCTOR');

    await waitFor(() => expect(screen.queryByText('superadmin')).not.toBeInTheDocument());
    expect(screen.getByText('alice')).toBeInTheDocument();
    expect(lastSent().get('roleId')).toBe(DOCTOR.id);
    expect(router.state.location.search).toBe(`?roleId=${DOCTOR.id}`);
  });

  test('facility scope', async () => {
    const { user, lastSent } = await openUsers('/users');
    expect(await screen.findByText('superadmin')).toBeInTheDocument();

    await user.type(facilityBox(), '  KE-002 ');
    await user.click(searchButton());

    await waitFor(() => expect(screen.queryByText('superadmin')).not.toBeInTheDocument());
    expect(screen.getByText('alice')).toBeInTheDocument();
    // Trimmed, as the facility is saved
    expect(lastSent().get('facilityScope')).toBe('KE-002');
  });

  test('empty facility omitted', async () => {
    const { user, router, lastSent } = await openUsers('/users?facilityScope=KE-002');
    expect(await screen.findByText('alice')).toBeInTheDocument();

    await user.clear(facilityBox());
    await user.type(facilityBox(), '   ');
    await user.click(searchButton());

    expect(await screen.findByText('superadmin')).toBeInTheDocument();
    // Sent as "facilityScope=", it would match nobody
    expect(lastSent().has('facilityScope')).toBe(false);
    expect(router.state.location.search).toBe('');
  });

  test('combined with AND', async () => {
    const { user, lastSent } = await openUsers('/users');
    await screen.findByRole('option', { name: 'DOCTOR' });

    await user.selectOptions(statusBox(), 'ACTIVE');
    await user.selectOptions(roleBox(), 'DOCTOR');
    await user.type(facilityBox(), 'KE-002');
    await user.type(searchBox(), 'ali{Enter}');

    await waitFor(() => expect(lastSent().get('q')).toBe('ali'));
    expect(lastSent().toString()).toBe(
      `page=1&pageSize=20&q=ali&status=ACTIVE&roleId=${DOCTOR.id}&facilityScope=KE-002`,
    );
    expect(await screen.findByText('alice')).toBeInTheDocument();
    expect(screen.queryByText('superadmin')).not.toBeInTheDocument();
  });

  test('resets page', async () => {
    server.use(...servedUsers([...USERS, ...manyUsers(20)]));
    const { user, router, lastSent } = await openUsers('/users?page=2');
    expect(await screen.findByText('user_015')).toBeInTheDocument();
    expect(lastSent().get('page')).toBe('2');

    await user.selectOptions(statusBox(), 'ACTIVE');

    expect(await screen.findByText('alice')).toBeInTheDocument();
    expect(lastSent().get('page')).toBe('1');
    expect(router.state.location.search).toBe('?status=ACTIVE');
  });

  test('address keeps filters', async () => {
    const address = `/users?q=ali&status=ACTIVE&roleId=${DOCTOR.id}&facilityScope=KE-002`;
    const { user, router, lastSent } = await openUsers(address);

    expect(await screen.findByText('alice')).toBeInTheDocument();
    expect(lastSent().toString()).toBe(
      `page=1&pageSize=20&q=ali&status=ACTIVE&roleId=${DOCTOR.id}&facilityScope=KE-002`,
    );
    expect(searchBox()).toHaveValue('ali');
    expect(statusBox()).toHaveValue('ACTIVE');
    await waitFor(() => expect(roleBox()).toHaveValue(DOCTOR.id));
    expect(facilityBox()).toHaveValue('KE-002');

    await user.selectOptions(statusBox(), 'LOCKED');
    expect(await screen.findByText('No users match these filters.')).toBeInTheDocument();

    // Back: the boxes show the earlier filters again
    await act(async () => {
      await router.navigate(-1);
    });

    expect(await screen.findByText('alice')).toBeInTheDocument();
    expect(statusBox()).toHaveValue('ACTIVE');
    expect(searchBox()).toHaveValue('ali');
  });

  test('roles not loaded', async () => {
    server.use(rolesForbiddenByGateway());
    await openUsers('/users');

    await waitFor(() => expect(roleBox()).toBeDisabled());
    expect(roleBox()).toHaveAccessibleDescription(
      "Roles can't be listed: Access denied: Insufficient permissions",
    );
    expect(
      screen.getByText("Roles can't be listed: Access denied: Insufficient permissions"),
    ).toBeVisible();
    expect(await screen.findByText('alice')).toBeInTheDocument();
    expect(statusBox()).toBeEnabled();
  });
});
