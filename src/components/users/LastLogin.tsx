import { format, parseISO } from 'date-fns';

const SHORT = 'd MMM yyyy, HH:mm';
const FULL = 'EEEE d MMMM yyyy, HH:mm:ss (zzzz)';
const NOT_RECORDED_TIP =
  'Recorded only when the user signs in and reaches the admin service. Users of other consoles show this until those consoles call the admin service.';

// The most recent login, in the browser's time zone; the full time on hover
export function LastLogin({ value }: { value: string | null }) {
  if (value === null) {
    return (
      <span title={NOT_RECORDED_TIP} className="text-gray-400">
        Not recorded
      </span>
    );
  }
  const moment = parseISO(value);
  return (
    <time dateTime={value} title={format(moment, FULL)}>
      {format(moment, SHORT)}
    </time>
  );
}
