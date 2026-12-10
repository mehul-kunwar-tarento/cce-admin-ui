import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Role, UserFilters as Filters, UserStatus } from '../../api/types';
import { useAllRoles } from '../../hooks/useRoles';
import { trimLikeServer } from '../../schemas/serverText';
import { INPUT, LABEL, SECONDARY_BUTTON } from '../shared/formStyles';

// Grey while locked, so a dropdown that can't be used doesn't look like one that can
const LOCKABLE_INPUT = `${INPUT} disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-500`;

interface UserFiltersProps {
  filters: Filters; // what applies now, from the address
  onApply: (filters: Filters) => void;
}

// Dropdowns apply when picked; the text boxes on Enter or Search. Each apply sends every box.
export function UserFilters({ filters, onApply }: UserFiltersProps) {
  const roles = useAllRoles();
  // What is typed, not applied yet
  const [search, setSearch] = useState(filters.q ?? '');
  const [facility, setFacility] = useState(filters.facilityScope ?? '');

  function apply(change: Partial<Filters>) {
    onApply({
      page: 1,
      q: filledOrNone(search),
      status: filters.status,
      roleId: filters.roleId,
      facilityScope: filledOrNone(facility),
      ...change,
    });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply({});
  }

  function pickStatus(event: ChangeEvent<HTMLSelectElement>) {
    apply({ status: statusOrAll(event.target.value) });
  }

  function pickRole(event: ChangeEvent<HTMLSelectElement>) {
    apply({ roleId: filledOrNone(event.target.value) });
  }

  return (
    <form
      onSubmit={submit}
      aria-label="Filter users"
      className="flex flex-wrap items-start gap-4 rounded-md border border-gray-200 bg-white p-4"
    >
      <div className="w-60">
        <label htmlFor="user-search" className={LABEL}>
          Search
        </label>
        <input
          id="user-search"
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="name, username or email"
          className={INPUT}
        />
      </div>
      <div className="w-40">
        <label htmlFor="user-status" className={LABEL}>
          Status
        </label>
        <select
          id="user-status"
          value={filters.status ?? ''}
          onChange={pickStatus}
          className={INPUT}
        >
          <option value="">All</option>
          <option value="ACTIVE">ACTIVE</option>
          <option value="INACTIVE">INACTIVE</option>
          <option value="LOCKED">LOCKED</option>
        </select>
      </div>
      <div className="w-56">
        <label htmlFor="user-role" className={LABEL}>
          Role
        </label>
        <select
          id="user-role"
          value={filters.roleId ?? ''}
          onChange={pickRole}
          disabled={roles.isError}
          aria-describedby={rolesNoteId(roles.error)}
          className={LOCKABLE_INPUT}
        >
          <option value="">All roles</option>
          <RoleOptions roles={roles.data} />
        </select>
        <RolesNote error={roles.error} />
      </div>
      <div className="w-48">
        <label htmlFor="user-facility" className={LABEL}>
          Facility scope (exact)
        </label>
        <input
          id="user-facility"
          value={facility}
          onChange={(event) => setFacility(event.target.value)}
          placeholder="e.g. KE-002"
          autoComplete="off"
          className={INPUT}
        />
      </div>
      <button type="submit" className={`mt-6 ${SECONDARY_BUTTON}`}>
        Search
      </button>
    </form>
  );
}

function RoleOptions({ roles }: { roles: Role[] | undefined }) {
  if (roles === undefined) {
    return null;
  }
  return (
    <>
      {roles.map((role) => (
        <option key={role.id} value={role.id}>
          {role.name}
        </option>
      ))}
    </>
  );
}

// Trimmed as the server trims; nothing left means "no filter" (an empty one would match nobody)
function filledOrNone(text: string): string | undefined {
  const trimmed = trimLikeServer(text);
  if (trimmed === '') {
    return undefined;
  }
  return trimmed;
}

// The dropdown only offers the three statuses and "All" ('')
function statusOrAll(value: string): UserStatus | undefined {
  if (value === '') {
    return undefined;
  }
  return value as UserStatus;
}

const ROLES_NOTE_ID = 'user-role-note';

// A caller who may list users but not roles still gets the other filters; this says why Role is locked
function RolesNote({ error }: { error: Error | null }) {
  if (error === null) {
    return null;
  }
  return (
    <p id={ROLES_NOTE_ID} className="mt-1 text-xs text-gray-500">
      Roles can't be listed: {error.message}
    </p>
  );
}

function rolesNoteId(error: Error | null): string | undefined {
  if (error === null) {
    return undefined;
  }
  return ROLES_NOTE_ID;
}
