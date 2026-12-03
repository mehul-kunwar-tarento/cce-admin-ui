import { Link, NavLink, Outlet, useParams } from 'react-router-dom';
import type { Role } from '../api/types';
import { DeleteRoleBox } from '../components/roles/DeleteRoleBox';
import { RoleDetailsForm } from '../components/roles/RoleDetailsForm';
import { QueryState } from '../components/shared/QueryState';
import { useRole } from '../hooks/useRoles';

export function RoleDetailPage() {
  const { id = '' } = useParams();
  const role = useRole(id);

  return (
    <section>
      <Link to="/roles" className="text-sm text-blue-700 hover:underline">
        ← Roles
      </Link>
      <div className="mt-3">
        <QueryState query={role} forbiddenAction="view this role">
          {(found) => <RoleDetail role={found} />}
        </QueryState>
      </div>
    </section>
  );
}

function RoleDetail({ role }: { role: Role }) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-mono text-xl font-semibold text-gray-900">{role.name}</h1>
        <p className="text-xs text-gray-500">The name can't be changed.</p>
        <SystemRoleNote isSystem={role.isSystem} />
      </div>
      {/* A different role gets a fresh form */}
      <RoleDetailsForm key={role.id} role={role} />
      <RoleTabs roleId={role.id} />
      <Outlet />
      <DeleteBox role={role} />
    </div>
  );
}

function SystemRoleNote({ isSystem }: { isSystem: boolean }) {
  if (!isSystem) {
    return null;
  }
  return (
    <p className="mt-2 text-sm text-gray-700">System role: it can't be changed or deleted.</p>
  );
}

function tabClass({ isActive }: { isActive: boolean }): string {
  if (isActive) {
    return 'border-b-2 border-blue-600 px-3 py-2 text-sm font-medium text-blue-700';
  }
  return 'border-b-2 border-transparent px-3 py-2 text-sm text-gray-600 hover:text-gray-900';
}

// Each tab has its own address, so refresh and Back open the same tab
function RoleTabs({ roleId }: { roleId: string }) {
  return (
    <nav aria-label="Role tabs" className="flex gap-2 border-b border-gray-200">
      <NavLink to={`/roles/${roleId}`} end className={tabClass}>
        Menus
      </NavLink>
      <NavLink to={`/roles/${roleId}/permissions`} className={tabClass}>
        Permissions
      </NavLink>
    </nav>
  );
}

// The system role has no Delete box
function DeleteBox({ role }: { role: Role }) {
  if (role.isSystem) {
    return null;
  }
  return <DeleteRoleBox role={role} />;
}
