import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { SyncFailedBanner } from './SyncFailedBanner';

const MESSAGE =
  'Role created. Gateway not reachable at http://localhost:8095. Retry with POST /admin/v1/roles/r-1/sync.';

describe('SyncFailedBanner', () => {
  test('heading and message', () => {
    render(<SyncFailedBanner message={MESSAGE} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Keycloak or gateway step failed')).toBeInTheDocument();
    expect(screen.getByText(MESSAGE)).toBeInTheDocument();
  });

  test('button only when passed', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { rerender } = render(<SyncFailedBanner message={MESSAGE} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();

    rerender(<SyncFailedBanner message={MESSAGE} action={{ label: 'Re-sync', onClick: onClick }} />);
    await user.click(screen.getByRole('button', { name: 'Re-sync' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <SyncFailedBanner
        message={MESSAGE}
        action={{ label: 'Syncing…', onClick: onClick, disabled: true }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Syncing…' })).toBeDisabled();
  });
});
