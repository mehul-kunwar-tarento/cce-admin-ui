import { useCallback, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Link, useLocation, useParams } from 'react-router-dom';
import type { User } from '../api/types';
import { QueryState } from '../components/shared/QueryState';
import { UnsavedChangesGuard } from '../components/shared/UnsavedChangesGuard';
import { LastLogin } from '../components/users/LastLogin';
import { PasswordBox } from '../components/users/PasswordBox';
import { ProfileBox } from '../components/users/ProfileBox';
import { StatusBox } from '../components/users/StatusBox';
import type { UserPageNote } from '../components/users/userPageNote';
import { UserRolesBox } from '../components/users/UserRolesBox';
import { UserStatusText } from '../components/users/UserStatusText';
import { useMe } from '../hooks/useMe';
import { useUser } from '../hooks/useUsers';

// The boxes that can hold unsaved edits, in the order they appear
const EDIT_BOXES = ['Profile', 'Roles', 'Status'];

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
  const me = useMe();
  // The caller's own page; unknown while /me loads or when it failed, so the server decides then
  const isOwnUser = me.data !== undefined && me.data.id === user.id;
  // The boxes with unsaved edits, e.g. ['Profile', 'Roles']
  const [dirtyBoxes, setDirtyBoxes] = useState<string[]>([]);

  // The same function on every draw, so the boxes' effects don't run again for nothing
  const markDirty = useCallback((box: string, dirty: boolean) => {
    setDirtyBoxes((old) => withBox(old, box, dirty));
  }, []);

  return (
    <div className="space-y-6">
      <UserHeader user={user} />
      {/* Each box copies the user once and keeps its own edits; another user gets fresh boxes */}
      <ProfileBox key={`profile-${user.id}`} user={user} onDirtyChange={markDirty} />
      <UserRolesBox
        key={`roles-${user.id}`}
        user={user}
        isOwnUser={isOwnUser}
        onDirtyChange={markDirty}
      />
      <StatusBox
        key={`status-${user.id}`}
        user={user}
        isOwnUser={isOwnUser}
        onDirtyChange={markDirty}
      />
      <PasswordBox user={user} />
      <UnsavedChangesGuard when={dirtyBoxes.length > 0} tabName={dirtyBoxes.join(', ')} />
    </div>
  );
}

// The list with the box added or taken out, in page order; the same list when nothing changes
function withBox(boxes: string[], box: string, dirty: boolean): string[] {
  if (boxes.includes(box) === dirty) {
    return boxes;
  }
  const next: string[] = [];
  for (const name of EDIT_BOXES) {
    let keep = boxes.includes(name);
    if (name === box) {
      keep = dirty;
    }
    if (keep) {
      next.push(name);
    }
  }
  return next;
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
