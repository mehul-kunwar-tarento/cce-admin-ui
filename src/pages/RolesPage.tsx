import { Link, useLocation, useSearchParams } from 'react-router-dom';
import type { Role } from '../api/types';
import { CreateRoleForm } from '../components/roles/CreateRoleForm';
import type { RolesListNote } from '../components/roles/rolesListNote';
import { Pagination } from '../components/shared/Pagination';
import { QueryState } from '../components/shared/QueryState';
import { SyncFailedBanner } from '../components/shared/SyncFailedBanner';
import { useRoles } from '../hooks/useRoles';

export function RolesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const page = pageFromAddress(searchParams);
  const roles = useRoles(page);

  function goToPage(next: number) {
    setSearchParams({ page: String(next) });
  }

  return (
    <section>
      <h1 className="text-xl font-semibold text-gray-900">Roles</h1>
      <DeleteNotice />
      <div className="mt-4">
        <CreateRoleForm />
      </div>
      <div className="mt-6">
        <QueryState query={roles} forbiddenAction="view roles">
          {(result) => (
            <>
              <RolesTable roles={result.items} />
              <Pagination
                page={result.page}
                pageSize={result.pageSize}
                total={result.total}
                onPageChange={goToPage}
              />
            </>
          )}
        </QueryState>
      </div>
    </section>
  );
}

// A note brought from the role page after a delete. The browser keeps it with this history
// entry, so a refresh shows it again; moving to another page drops it.
function DeleteNotice() {
  const location = useLocation();
  const note = location.state as RolesListNote | null;
  if (note === null) {
    return null;
  }
  if (note.deletedName !== undefined) {
    return (
      <p role="status" className="mt-3 text-sm font-medium text-green-700">
        Role {note.deletedName} deleted.
      </p>
    );
  }
  if (note.syncFailedMessage !== undefined) {
    // No button: the role is gone, so there is nothing to re-sync
    return (
      <div className="mt-3">
        <SyncFailedBanner message={note.syncFailedMessage} />
      </div>
    );
  }
  return null;
}

// ?page=2 → 2; missing or not a whole number from 1 up → the first page
function pageFromAddress(searchParams: URLSearchParams): number {
  const page = Number(searchParams.get('page'));
  if (Number.isInteger(page) && page >= 1) {
    return page;
  }
  return 1;
}

function RolesTable({ roles }: { roles: Role[] }) {
  if (roles.length === 0) {
    return <p className="text-sm text-gray-500">No roles on this page.</p>;
  }
  return (
    <table className="w-full rounded-md border border-gray-200 bg-white text-left text-sm">
      <thead className="border-b border-gray-200 text-gray-500">
        <tr>
          <th className="px-4 py-2 font-medium">Name</th>
          <th className="px-4 py-2 font-medium">Display name</th>
          <th className="px-4 py-2 font-medium">Description</th>
          <th className="px-4 py-2">
            <span className="sr-only">Open</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {roles.map((role) => (
          <RoleRow key={role.id} role={role} />
        ))}
      </tbody>
    </table>
  );
}

function RoleRow({ role }: { role: Role }) {
  return (
    <tr className="border-b border-gray-100 last:border-0">
      <td className="px-4 py-2 font-mono text-gray-900">
        {role.name} <SystemLock isSystem={role.isSystem} />
      </td>
      <td className="px-4 py-2 text-gray-700">{role.displayName}</td>
      <td className="px-4 py-2 text-gray-500">{descriptionText(role.description)}</td>
      <td className="px-4 py-2 text-right">
        <Link
          to={`/roles/${role.id}`}
          aria-label={`Open ${role.name}`}
          className="rounded-md border border-gray-300 px-2.5 py-1 text-gray-700 hover:bg-gray-50"
        >
          Open
        </Link>
      </td>
    </tr>
  );
}

function SystemLock({ isSystem }: { isSystem: boolean }) {
  if (!isSystem) {
    return null;
  }
  return (
    <span role="img" aria-label="System role" title="System role: it can't be changed or deleted.">
      🔒
    </span>
  );
}

function descriptionText(description: string | null): string {
  if (description === null || description === '') {
    return '—';
  }
  return description;
}
