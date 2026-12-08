import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table';
import type { PaginationState, Updater } from '@tanstack/react-table';
import type { ReactNode } from 'react';
import type { User, UserRoleRef, UserStatus } from '../../api/types';
import { Pagination } from '../shared/Pagination';
import { LastLogin } from './LastLogin';

const STATUS_COLOURS: Record<UserStatus, string> = {
  ACTIVE: 'text-green-700',
  INACTIVE: 'text-gray-500',
  LOCKED: 'text-amber-700',
};

const columnHelper = createColumnHelper<User>();

// What each column shows and how
const COLUMNS = [
  columnHelper.accessor('username', { header: 'Username' }),
  columnHelper.accessor('email', { header: 'Email' }),
  columnHelper.accessor('status', {
    header: 'Status',
    cell: (info) => <StatusText status={info.getValue()} />,
  }),
  columnHelper.accessor('roles', {
    header: 'Roles',
    cell: (info) => roleNames(info.getValue()),
  }),
  columnHelper.accessor('facilityScope', {
    header: 'Facility scope',
    cell: (info) => textOrDash(info.getValue()),
  }),
  columnHelper.accessor('lastLoginAt', {
    header: 'Last login',
    // One line, e.g. "8 Dec 2026, 11:31"
    cell: (info) => (
      <span className="whitespace-nowrap">
        <LastLogin value={info.getValue()} />
      </span>
    ),
  }),
];

interface UsersTableProps {
  users: User[]; // one page, as the server sent it
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  actions: (user: User) => ReactNode; // the row's buttons, drawn after the six columns
}

// One page of users; the server filters, sorts and cuts the pages
export function UsersTable({
  users,
  page,
  pageSize,
  total,
  onPageChange,
  actions,
}: UsersTableProps) {
  // The table may hand over the new paging, or a function that makes it from the old one
  function changePaging(updater: Updater<PaginationState>) {
    const old = { pageIndex: page - 1, pageSize: pageSize };
    let next = updater;
    if (typeof updater === 'function') {
      next = updater(old);
    }
    onPageChange((next as PaginationState).pageIndex + 1);
  }

  // eslint-disable-next-line react-hooks/incompatible-library -- the app doesn't use the React Compiler
  const table = useReactTable({
    data: users,
    columns: COLUMNS,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (user) => user.id,
    manualPagination: true,
    rowCount: total,
    state: { pagination: { pageIndex: page - 1, pageSize: pageSize } },
    onPaginationChange: changePaging,
  });

  if (users.length === 0) {
    return <p className="text-sm text-gray-500">No users match these filters.</p>;
  }
  return (
    <>
      {/* Scrolls sideways inside its own box when wider than the page, instead of the whole page
          sliding under the sidebar */}
      <div className="overflow-x-auto rounded-md border border-gray-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-gray-200 text-gray-500">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th key={header.id} className="px-4 py-2 font-medium">
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
                <th className="px-4 py-2">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {table.getRowModel().rows.map((row) => (
              <tr key={row.id} className="border-b border-gray-100 last:border-0">
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className="px-4 py-2 text-gray-700">
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
                  </td>
                ))}
                <td className="px-4 py-2">{actions(row.original)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={(next) => table.setPageIndex(next - 1)}
      />
    </>
  );
}

function StatusText({ status }: { status: UserStatus }) {
  return <span className={`font-medium ${STATUS_COLOURS[status]}`}>{status}</span>;
}

// e.g. "DOCTOR, NURSE" (the server sends them A→Z)
function roleNames(roles: UserRoleRef[]): string {
  const names: string[] = [];
  for (const role of roles) {
    names.push(role.name);
  }
  return names.join(', ');
}

function textOrDash(text: string | null): string {
  if (text === null || text === '') {
    return '—';
  }
  return text;
}
