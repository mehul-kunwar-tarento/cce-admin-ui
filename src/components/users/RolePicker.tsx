import type { UseFormRegisterReturn } from 'react-hook-form';
import type { Role } from '../../api/types';
import { useAllRoles } from '../../hooks/useRoles';
import { QueryState } from '../shared/QueryState';

interface RolePickerProps {
  registration: UseFormRegisterReturn; // form.register('roleIds'): every box adds to one list
  disabled?: boolean;
  describedBy?: string; // the id of the message under the boxes
}

// A checkbox per role, all roles (read page by page); system roles can be given too
export function RolePicker({ registration, disabled = false, describedBy }: RolePickerProps) {
  const roles = useAllRoles();
  return (
    <QueryState query={roles} forbiddenAction="view roles">
      {(all) => (
        <div className="flex flex-wrap gap-x-5 gap-y-2" aria-describedby={describedBy}>
          {all.map((role) => (
            <RoleBox key={role.id} role={role} registration={registration} disabled={disabled} />
          ))}
        </div>
      )}
    </QueryState>
  );
}

interface RoleBoxProps {
  role: Role;
  registration: UseFormRegisterReturn;
  disabled: boolean;
}

function RoleBox({ role, registration, disabled }: RoleBoxProps) {
  return (
    <label className="flex items-center gap-1.5 text-sm text-gray-800" title={role.displayName}>
      <input type="checkbox" value={role.id} disabled={disabled} {...registration} />
      <span className="font-mono">{role.name}</span>
      <SystemLock isSystem={role.isSystem} />
    </label>
  );
}

function SystemLock({ isSystem }: { isSystem: boolean }) {
  if (!isSystem) {
    return null;
  }
  return (
    <span role="img" aria-label="System role" title="System role">
      🔒
    </span>
  );
}
