import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { LoadingSpinner } from './LoadingSpinner';

test('shows a loading status', () => {
  render(<LoadingSpinner />);

  expect(screen.getByRole('status')).toHaveTextContent('Loading…');
});
