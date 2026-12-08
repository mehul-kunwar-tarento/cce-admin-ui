import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
// The type is called UserFilters too, like the filter bar; here it is just "Filters"
import type { User, UserFilters as Filters, UserStatus } from '../api/types';
import { PRIMARY_BUTTON } from '../components/shared/formStyles';
import { QueryState } from '../components/shared/QueryState';
import { UserFilters } from '../components/users/UserFilters';
import { UserRowActions } from '../components/users/UserRowActions';
import { UserRowNote } from '../components/users/UserRowNote';
import type { RowNote } from '../components/users/UserRowNote';
import { UsersTable } from '../components/users/UsersTable';
import { useMe } from '../hooks/useMe';
import { useUsers } from '../hooks/useUsers';
import { pageFromAddress } from './pageFromAddress';

const STATUSES: UserStatus[] = ['ACTIVE', 'INACTIVE', 'LOCKED'];

export function UsersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = filtersFromAddress(searchParams);
  const users = useUsers(filters);
  const me = useMe();
  // What the last row button did, shown above the table
  const [note, setNote] = useState<RowNote>(null);

  // Any filter change starts again at the first page
  function applyFilters(next: Filters) {
    setSearchParams(addressOf({ ...next, page: 1 }));
  }

  function goToPage(page: number) {
    setSearchParams(addressOf({ ...filters, page: page }));
  }

  // The caller's own row; unknown while /me loads or when it failed, so the server decides then
  function isOwnRow(user: User): boolean {
    return me.data !== undefined && me.data.id === user.id;
  }

  function rowActions(user: User) {
    return <UserRowActions user={user} isOwnRow={isOwnRow(user)} onNote={setNote} />;
  }

  return (
    <section>
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold text-gray-900">Users</h1>
        <Link to="/users/new" className={PRIMARY_BUTTON}>
          + New user
        </Link>
      </div>
      <div className="mt-4">
        {/* Drawn fresh when the address changes (e.g. Back), so the boxes show what applies */}
        <UserFilters key={searchParams.toString()} filters={filters} onApply={applyFilters} />
      </div>
      <div className="mt-4">
        <UserRowNote note={note} />
      </div>
      <div className="mt-4">
        <QueryState query={users} forbiddenAction="view users">
          {(result) => (
            <UsersTable
              users={result.items}
              page={result.page}
              pageSize={result.pageSize}
              total={result.total}
              onPageChange={goToPage}
              actions={rowActions}
            />
          )}
        </QueryState>
      </div>
    </section>
  );
}

// The filters and page in the address; an unknown status counts as "all"
function filtersFromAddress(searchParams: URLSearchParams): Filters {
  const filters: Filters = { page: pageFromAddress(searchParams) };
  const q = searchParams.get('q');
  if (q !== null && q !== '') {
    filters.q = q;
  }
  const status = searchParams.get('status');
  for (const known of STATUSES) {
    if (status === known) {
      filters.status = known;
    }
  }
  const roleId = searchParams.get('roleId');
  if (roleId !== null && roleId !== '') {
    filters.roleId = roleId;
  }
  const facilityScope = searchParams.get('facilityScope');
  if (facilityScope !== null && facilityScope !== '') {
    filters.facilityScope = facilityScope;
  }
  return filters;
}

// Only the filters that are set go into the address; the first page needs no number
function addressOf(filters: Filters): Record<string, string> {
  const address: Record<string, string> = {};
  addIfSet(address, 'q', filters.q);
  addIfSet(address, 'status', filters.status);
  addIfSet(address, 'roleId', filters.roleId);
  addIfSet(address, 'facilityScope', filters.facilityScope);
  if (filters.page > 1) {
    address.page = String(filters.page);
  }
  return address;
}

function addIfSet(address: Record<string, string>, name: string, value: string | undefined) {
  if (value !== undefined) {
    address[name] = value;
  }
}
