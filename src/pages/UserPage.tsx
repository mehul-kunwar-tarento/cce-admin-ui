import { format, parseISO } from 'date-fns';
import { Link, useLocation, useParams } from 'react-router-dom';
import type { User } from '../api/types';
import { QueryState } from '../components/shared/QueryState';
import { LastLogin } from '../components/users/LastLogin';
import { PasswordBox } from '../components/users/PasswordBox';
import { ProfileBox } from '../components/users/ProfileBox';
import type { UserPageNote } from '../components/users/userPageNote';
import { UserStatusText } from '../components/users/UserStatusText';
import { useUser } from '../hooks/useUsers';

export function UserPage() {
  const { id = '' } = useParams();
  const user = useUser(id);

  return (
    <section className="max-w-3xl">
      <Link to="/users" className="text-sm text-blue-700 hover:underline">
        ← Users
      </Link>
      <CreatedNote />
      <div className="mt-3">
        {/* An unknown id shows the server's "No user with id …." here; the link above leads back */}
        <QueryState query={user} forbiddenAction="view this user">
          {(found) => <UserDetail user={found} />}
        </QueryState>
      </div>
    </section>
  );
}

function UserDetail({ user }: { user: User }) {
  return (
    <div className="space-y-6">
      <UserHeader user={user} />
      {/* Each box copies the user once and keeps its own edits; another user gets fresh boxes */}
      <ProfileBox key={user.id} user={user} />
      <PasswordBox user={user} />
    </div>
  );
}

// Read straight from the user, so it always shows the latest
function UserHeader({ user }: { user: User }) {
  return (
    <div>
      <div className="flex items-baseline gap-4">
        <h1 className="font-mono text-xl font-semibold text-gray-900">{user.username}</h1>
        <UserStatusText status={user.status} />
      </div>
      <p className="mt-1 text-sm text-gray-600">
        Created {format(parseISO(user.createdAt), 'd MMM yyyy')} · Last login:{' '}
        <LastLogin value={user.lastLoginAt} />
      </p>
    </div>
  );
}

// Brought from the New user page in the navigation state
function CreatedNote() {
  const note = useLocation().state as UserPageNote | null;
  if (note === null || note.created !== true) {
    return null;
  }
  return (
    <p
      role="status"
      className="mt-3 rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900"
    >
      User created. They have no password yet: use Reset password to send them the set-password
      email.
    </p>
  );
}
