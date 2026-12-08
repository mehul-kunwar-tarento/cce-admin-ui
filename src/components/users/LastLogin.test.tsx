import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { LastLogin } from './LastLogin';

describe('LastLogin', () => {
  afterEach(() => {
    process.env.TZ = 'UTC';
  });

  test('value and not recorded', () => {
    const { rerender } = render(<LastLogin value="2026-12-03T21:03:28Z" />);

    const time = screen.getByText('3 Dec 2026, 21:03');
    expect(time).toHaveAttribute('title', 'Thursday 3 December 2026, 21:03:28 (GMT+00:00)');

    rerender(<LastLogin value={null} />);

    const notRecorded = screen.getByText('Not recorded');
    expect(notRecorded).toHaveClass('text-gray-400');
    expect(notRecorded).toHaveAttribute(
      'title',
      'Recorded only when the user signs in and reaches the admin service. Users of other consoles show this until those consoles call the admin service.',
    );
  });

  test("browser's time zone", () => {
    process.env.TZ = 'Asia/Kolkata';

    render(<LastLogin value="2026-12-03T21:03:28Z" />);

    expect(screen.getByText('4 Dec 2026, 02:33')).toBeInTheDocument();
  });

  test('reads six-digit fractions of a second', () => {
    render(<LastLogin value="2026-11-27T21:36:22.303927Z" />);

    expect(screen.getByText('27 Nov 2026, 21:36')).toBeInTheDocument();
  });
});
