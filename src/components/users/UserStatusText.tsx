import type { UserStatus } from '../../api/types';

const STATUS_COLOURS: Record<UserStatus, string> = {
  ACTIVE: 'text-green-700',
  INACTIVE: 'text-gray-500',
  LOCKED: 'text-amber-700',
};

// The status word in its colour, the same in the list and on the user's page
export function UserStatusText({ status }: { status: UserStatus }) {
  return <span className={`font-medium ${STATUS_COLOURS[status]}`}>{status}</span>;
}
