import { ApiError } from '../../api/client';
import { getUsername, logout } from '../../auth/keycloak';
import { useMe } from '../../hooks/useMe';

// A 403 comes from the gateway (no rule for /me) or from the service (account not active), so its own words say which
function problemNote(error: Error): string {
  if (error instanceof ApiError && error.code === 'FORBIDDEN') {
    return `Roles not available: ${error.message}`;
  }
  return 'Profile could not be loaded';
}

function rolesText(roles: string[]): string {
  if (roles.length === 0) {
    return 'no roles';
  }
  return roles.join(', ');
}

// Who is logged in: from /me, or the username from the token while /me is loading or failed.
// Roles are never taken from the token: the service reads them fresh from its database.
function CurrentUser() {
  const me = useMe();

  if (me.isPending) {
    return <span className="text-sm text-gray-700">{getUsername()}</span>;
  }
  if (me.isError) {
    return (
      <span className="flex items-center gap-2 text-sm text-gray-700">
        <span>{getUsername()}</span>
        <span className="text-xs text-amber-700">{problemNote(me.error)}</span>
      </span>
    );
  }
  return (
    <span className="text-sm text-gray-700">
      {me.data.username} · {rolesText(me.data.roles)}
    </span>
  );
}

function signOut() {
  logout();
}

export function Header() {
  return (
    <header className="sticky top-0 z-20 flex items-center justify-end gap-4 border-b border-gray-200 bg-white px-6 py-2.5">
      <CurrentUser />
      <button
        type="button"
        onClick={signOut}
        className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 hover:text-gray-700"
      >
        Sign out
      </button>
    </header>
  );
}
