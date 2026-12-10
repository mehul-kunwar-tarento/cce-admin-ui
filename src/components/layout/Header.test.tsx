import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { App } from '../../App';
import { logout } from '../../auth/keycloak';
import { meForbiddenByGateway, meNetworkError, meNotActive } from '../../test/handlers/me';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { Header } from './Header';

// The sidebar and Sign out must keep working whatever /me answers
async function expectShellStillWorks() {
  const user = userEvent.setup();
  expect(screen.getByRole('link', { name: 'Users' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Roles' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Menus' })).toBeInTheDocument();

  await user.click(screen.getByRole('link', { name: 'Roles' }));
  expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument();

  await user.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(vi.mocked(logout)).toHaveBeenCalledTimes(1);
}

describe('Header', () => {
  test('shows username and roles from /me', async () => {
    renderWithProviders(<Header />);

    expect(await screen.findByText('superadmin · SUPER_ADMIN')).toBeInTheDocument();
  });

  test('403 on /me', async () => {
    server.use(meForbiddenByGateway());
    renderWithProviders(<App />, '/users');

    expect(
      await screen.findByText('Roles not available: Access denied: Insufficient permissions'),
    ).toBeInTheDocument();
    // The username comes from the token. Only the header counts: the users list has these names too
    const header = within(screen.getByRole('banner'));
    expect(header.getByText('superadmin')).toBeInTheDocument();
    expect(header.queryByText(/SUPER_ADMIN/)).not.toBeInTheDocument();
    await expectShellStillWorks();
  });

  test('not active on /me', async () => {
    server.use(meNotActive());
    renderWithProviders(<App />, '/users');

    expect(
      await screen.findByText(
        'Roles not available: Your account is not active. Ask an administrator to activate it.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no permission for/)).not.toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('superadmin')).toBeInTheDocument();
  });

  test('network error on /me', async () => {
    server.use(meNetworkError());
    renderWithProviders(<App />, '/users');

    expect(await screen.findByText('Profile could not be loaded')).toBeInTheDocument();
    expect(within(screen.getByRole('banner')).getByText('superadmin')).toBeInTheDocument();
    await expectShellStillWorks();
  });

  test('Sign out calls logout', async () => {
    const user = userEvent.setup();
    renderWithProviders(<Header />);

    await user.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(vi.mocked(logout)).toHaveBeenCalledTimes(1);
  });
});
