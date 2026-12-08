import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ApiError } from '../../api/client';
import type { User, UserStatus } from '../../api/types';
import { useChangeUserStatus, useResetPassword } from '../../hooks/useUsers';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { SECONDARY_BUTTON } from '../shared/formStyles';
import type { RowNote } from './UserRowNote';

const OWN_STATUS_TIP = "You can't change your own status.";
const NOT_ACTIVE_TIP = 'Activate the user first.';

interface UserRowActionsProps {
  user: User;
  isOwnRow: boolean; // known from /me; false when /me failed, so the server decides
  onNote: (note: RowNote) => void;
}

// A row's own buttons: each row waits for the server on its own
export function UserRowActions({ user, isOwnRow, onNote }: UserRowActionsProps) {
  const changeStatus = useChangeUserStatus();
  const resetPassword = useResetPassword();
  const [asking, setAsking] = useState(false);

  async function setStatus(status: UserStatus) {
    onNote(null);
    try {
      await changeStatus.mutateAsync({ id: user.id, status: status });
      onNote({ kind: 'done', text: `${user.username} ${statusDoneWord(status)}.` });
    } catch (error) {
      onNote(failureNote(user.username, error as Error, "change users' status"));
    }
    setAsking(false);
  }

  async function sendReset() {
    onNote(null);
    try {
      await resetPassword.mutateAsync(user.id);
      onNote({ kind: 'done', text: `Password reset email sent to ${user.email}.` });
    } catch (error) {
      onNote(failureNote(user.username, error as Error, 'reset passwords'));
    }
  }

  return (
    <div className="flex justify-end gap-2 whitespace-nowrap">
      <Link
        to={`/users/${user.id}`}
        aria-label={`View ${user.username}`}
        className={SECONDARY_BUTTON}
      >
        View
      </Link>
      <StatusButton
        user={user}
        isOwnRow={isOwnRow}
        pending={changeStatus.isPending}
        onDeactivate={() => setAsking(true)}
        onActivate={() => setStatus('ACTIVE')}
      />
      {/* The tooltip is on the wrapper: a disabled button ignores the mouse in some browsers */}
      <span title={resetTip(user.status)}>
        <button
          type="button"
          onClick={sendReset}
          disabled={user.status !== 'ACTIVE' || resetPassword.isPending}
          aria-label={`Reset password for ${user.username}`}
          className={SECONDARY_BUTTON}
        >
          {resetLabel(resetPassword.isPending)}
        </button>
      </span>
      <DeactivateQuestion
        show={asking}
        username={user.username}
        pending={changeStatus.isPending}
        onConfirm={() => setStatus('INACTIVE')}
        onCancel={() => setAsking(false)}
      />
    </div>
  );
}

interface StatusButtonProps {
  user: User;
  isOwnRow: boolean;
  pending: boolean;
  onDeactivate: () => void;
  onActivate: () => void;
}

// ACTIVE → Deactivate (asks first); INACTIVE or LOCKED → Activate (asks nothing)
function StatusButton({ user, isOwnRow, pending, onDeactivate, onActivate }: StatusButtonProps) {
  if (user.status !== 'ACTIVE') {
    let label = 'Activate';
    if (pending) {
      label = 'Activating…';
    }
    return (
      <button
        type="button"
        onClick={onActivate}
        disabled={pending}
        aria-label={`Activate ${user.username}`}
        className={SECONDARY_BUTTON}
      >
        {label}
      </button>
    );
  }
  let tip: string | undefined = undefined;
  if (isOwnRow) {
    tip = OWN_STATUS_TIP;
  }
  return (
    <span title={tip}>
      <button
        type="button"
        onClick={onDeactivate}
        disabled={isOwnRow || pending}
        aria-label={`Deactivate ${user.username}`}
        className={SECONDARY_BUTTON}
      >
        Deactivate
      </button>
    </span>
  );
}

interface DeactivateQuestionProps {
  show: boolean;
  username: string;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeactivateQuestion({
  show,
  username,
  pending,
  onConfirm,
  onCancel,
}: DeactivateQuestionProps) {
  if (!show) {
    return null;
  }
  let confirmLabel = 'Deactivate';
  if (pending) {
    confirmLabel = 'Deactivating…';
  }
  return (
    <ConfirmDialog
      title="Deactivate user"
      message={`Deactivate ${username}? They will be logged out of every console and cannot log in until activated again.`}
      confirmLabel={confirmLabel}
      pending={pending}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

function statusDoneWord(status: UserStatus): string {
  if (status === 'ACTIVE') {
    return 'activated';
  }
  return 'deactivated';
}

function resetTip(status: UserStatus): string | undefined {
  if (status === 'ACTIVE') {
    return undefined;
  }
  return NOT_ACTIVE_TIP;
}

function resetLabel(pending: boolean): string {
  if (pending) {
    return 'Sending…';
  }
  return 'Reset password';
}

// A 502 goes to the amber banner; anything else (own status, no permission…) to a red note
function failureNote(username: string, error: Error, forbiddenAction: string): RowNote {
  if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
    return { kind: 'syncFailed', username: username, message: error.message };
  }
  return { kind: 'error', username: username, error: error, forbiddenAction: forbiddenAction };
}
