import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { App } from './App';
import { renderWithProviders } from './test/renderWithProviders';

describe('App routes', () => {
  test('/ goes to /users', async () => {
    renderWithProviders(<App />, '/');

    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
  });

  test('each link opens its page', async () => {
    const user = userEvent.setup();
    renderWithProviders(<App />, '/users');

    await user.click(screen.getByRole('link', { name: 'Roles' }));
    expect(await screen.findByRole('heading', { name: 'Roles' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Menus' }));
    expect(await screen.findByRole('heading', { name: 'Menus' })).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Users' }));
    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
  });

  test('unknown address goes to /users', async () => {
    renderWithProviders(<App />, '/rolez');

    expect(await screen.findByRole('heading', { name: 'Users' })).toBeInTheDocument();
  });
});
