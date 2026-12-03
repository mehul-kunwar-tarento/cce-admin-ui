import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '../../api/client';
import type { Role } from '../../api/types';
import { useDeleteRole } from '../../hooks/useRoles';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { FormError } from '../shared/FormError';
import { DANGER_BUTTON } from '../shared/formStyles';
import type { RolesListNote } from './rolesListNote';

export function DeleteRoleBox({ role }: { role: Role }) {
  const deleteRole = useDeleteRole();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const [boxError, setBoxError] = useState<Error | null>(null);

  function backToList(note: RolesListNote) {
    navigate('/roles', { state: note });
  }

  async function confirmDelete() {
    setBoxError(null);
    try {
      await deleteRole.mutateAsync(role.id);
      backToList({ deletedName: role.name });
    } catch (error) {
      showDeleteError(error as Error);
    }
  }

  function showDeleteError(error: Error) {
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      // The role is deleted; Keycloak cleans up on a later sync, so nothing is left to do here
      backToList({ syncFailedMessage: error.message });
      return;
    }
    setAsking(false);
    setBoxError(error);
  }

  return (
    <div className="rounded-md border border-red-200 bg-white p-4">
      <h2 className="text-base font-semibold text-gray-900">Delete role</h2>
      <div className="mt-2 flex items-center justify-between gap-4">
        <p className="text-sm text-gray-600">Only possible when no user holds this role.</p>
        <button type="button" onClick={() => setAsking(true)} className={DANGER_BUTTON}>
          Delete role
        </button>
      </div>
      <div className="mt-3">
        <FormError error={boxError} forbiddenAction="delete roles" />
      </div>
      <DeleteQuestion
        show={asking}
        roleName={role.name}
        pending={deleteRole.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setAsking(false)}
      />
    </div>
  );
}

interface DeleteQuestionProps {
  show: boolean;
  roleName: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeleteQuestion({ show, roleName, pending, onConfirm, onCancel }: DeleteQuestionProps) {
  if (!show) {
    return null;
  }
  let confirmLabel = 'Delete';
  if (pending) {
    confirmLabel = 'Deleting…';
  }
  return (
    <ConfirmDialog
      title="Delete role"
      message={`Delete ${roleName}? Its menus and permissions are removed too, and the gateway deletes its Keycloak role.`}
      confirmLabel={confirmLabel}
      pending={pending}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
