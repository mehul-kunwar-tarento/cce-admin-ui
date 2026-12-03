import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { LoginFailed } from './LoginFailed';

test('Retry calls onRetry', async () => {
  const user = userEvent.setup();
  const onRetry = vi.fn();
  render(<LoginFailed onRetry={onRetry} />);

  expect(screen.getByRole('heading', { name: 'Login failed' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Retry' }));

  expect(onRetry).toHaveBeenCalledTimes(1);
});
