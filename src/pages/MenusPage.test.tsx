import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import { App } from '../App';
import { menusForbiddenByGateway } from '../test/handlers/menus';
import { renderWithProviders } from '../test/renderWithProviders';
import { server } from '../test/server';
import { MenusPage } from './MenusPage';

describe('MenusPage', () => {
  test('shows the hint', async () => {
    renderWithProviders(<MenusPage />, '/menus');

    expect(
      screen.getByText(
        "A menu here describes an insights-ui screen. Adding one doesn't create the screen.",
      ),
    ).toBeInTheDocument();
    expect(await screen.findByRole('table')).toBeInTheDocument();
  });

  test('403 inline', async () => {
    server.use(menusForbiddenByGateway());
    const user = userEvent.setup();
    const { router } = renderWithProviders(<App />, '/menus');

    expect(
      await screen.findByText(
        "You don't have permission to view menus. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText('Access denied: Insufficient permissions')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Users' }));

    expect(router.state.location.pathname).toBe('/users');
  });
});
