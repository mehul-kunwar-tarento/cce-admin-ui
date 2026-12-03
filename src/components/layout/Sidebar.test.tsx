import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { App } from '../../App';
import { renderWithProviders } from '../../test/renderWithProviders';
import { server } from '../../test/server';
import { Sidebar } from './Sidebar';

describe('Sidebar', () => {
  test('fixed links, no /me/menus call', async () => {
    const paths: string[] = [];
    server.events.on('request:start', ({ request }) => {
      paths.push(new URL(request.url).pathname);
    });

    renderWithProviders(<App />, '/users');
    await screen.findByText('superadmin · SUPER_ADMIN');

    expect(screen.getByRole('link', { name: 'Users' })).toHaveAttribute('href', '/users');
    expect(screen.getByRole('link', { name: 'Roles' })).toHaveAttribute('href', '/roles');
    expect(screen.getByRole('link', { name: 'Menus' })).toHaveAttribute('href', '/menus');
    expect(paths).toContain('/admin/v1/me');
    expect(paths).not.toContain('/admin/v1/me/menus');
    server.events.removeAllListeners();
  });

  test('marks the current page', () => {
    renderWithProviders(<Sidebar />, '/roles');

    expect(screen.getByRole('link', { name: 'Roles' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Users' })).not.toHaveAttribute('aria-current');
  });
});
