import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { ErrorNotice } from './ErrorNotice';

test('shows the message as an alert', () => {
  render(<ErrorNotice message="Could not reach the server. Is the gateway running?" />);

  expect(screen.getByRole('alert')).toHaveTextContent(
    'Could not reach the server. Is the gateway running?',
  );
});
