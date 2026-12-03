import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { ForbiddenNotice } from './ForbiddenNotice';

describe('ForbiddenNotice', () => {
  test('fixed text with the action', () => {
    render(<ForbiddenNotice action="view roles" />);

    expect(
      screen.getByText(
        "You don't have permission to view roles. Ask an administrator if you need access.",
      ),
    ).toBeInTheDocument();
  });

  test('server message underneath only when given', () => {
    const { rerender } = render(<ForbiddenNotice action="view users" />);
    expect(screen.getByRole('alert').querySelectorAll('p')).toHaveLength(1);

    rerender(
      <ForbiddenNotice
        action="view users"
        serverMessage="Your account is not active. Ask an administrator to activate it."
      />,
    );
    expect(
      screen.getByText('Your account is not active. Ask an administrator to activate it.'),
    ).toBeInTheDocument();
  });
});
