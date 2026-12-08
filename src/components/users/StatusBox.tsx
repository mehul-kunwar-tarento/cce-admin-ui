import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { ApiError } from '../../api/client';
import type { User, UserStatus } from '../../api/types';
import { useChangeUserStatus } from '../../hooks/useUsers';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { FormError } from '../shared/FormError';
import { PRIMARY_BUTTON } from '../shared/formStyles';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';

const STATUSES: UserStatus[] = ['ACTIVE', 'INACTIVE', 'LOCKED'];

interface StatusValues {
  status: UserStatus;
}

interface StatusBoxProps {
  user: User;
  isOwnUser: boolean; // known from /me; false when /me failed, so the server decides
  onDirtyChange: (box: string, dirty: boolean) => void;
}

export function StatusBox({ user, isOwnUser, onDirtyChange }: StatusBoxProps) {
  const changeStatus = useChangeUserStatus();
  // Read once: later reads of the user leave the pick alone
  const form = useForm<StatusValues>({ defaultValues: { status: user.status } });
  const picked = useWatch({ control: form.control, name: 'status' });
  // This box's own starting point: the status it was opened with, or its last save's answer
  const startedAs = form.formState.defaultValues?.status;
  const changed = picked !== startedAs;
  const [asking, setAsking] = useState(false);
  const [saved, setSaved] = useState(false);
  const [syncFailed, setSyncFailed] = useState<string | null>(null);
  const [boxError, setBoxError] = useState<Error | null>(null);

  useEffect(() => {
    onDirtyChange('Status', changed);
  }, [changed, onDirtyChange]);

  // Closing an open account asks first; INACTIVE ↔ LOCKED and opening it don't
  function clickSave() {
    if (startedAs === 'ACTIVE' && picked !== 'ACTIVE') {
      setAsking(true);
      return;
    }
    void save();
  }

  async function save() {
    setSaved(false);
    setSyncFailed(null);
    setBoxError(null);
    try {
      const updated = await changeStatus.mutateAsync({ id: user.id, status: picked });
      form.reset({ status: updated.status });
      setSaved(true);
    } catch (error) {
      showSaveError(error as Error);
    }
    setAsking(false);
  }

  // The user record is as it was in each of these, so the pick stays
  function showSaveError(error: Error) {
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      setSyncFailed(error.message);
      return;
    }
    setBoxError(error);
  }

  return (
    <section
      aria-labelledby="status-heading"
      className="rounded-md border border-gray-200 bg-white p-4"
    >
      <h2 id="status-heading" className="text-base font-semibold text-gray-900">
        Status
      </h2>
      <div className="mt-3 space-y-3">
        <FormError error={boxError} forbiddenAction="change users' status" />
        <SyncFailedNotice message={syncFailed} />
        <fieldset className="flex gap-6" disabled={isOwnUser}>
          <legend className="sr-only">Status</legend>
          {STATUSES.map((status) => (
            <label key={status} className="flex items-center gap-1.5 text-sm text-gray-800">
              <input type="radio" value={status} {...form.register('status')} />
              {status}
            </label>
          ))}
        </fieldset>
        <p className="text-xs text-gray-500">
          INACTIVE and LOCKED both close the Keycloak account; only the label differs.
        </p>
        <SaveOrOwnNote
          isOwnUser={isOwnUser}
          changed={changed}
          pending={changeStatus.isPending}
          onClick={clickSave}
        />
      </div>
      <SavedMessage show={saved && !changed} />
      <CloseQuestion
        show={asking}
        username={user.username}
        status={picked}
        pending={changeStatus.isPending}
        onConfirm={() => void save()}
        onCancel={() => setAsking(false)}
      />
    </section>
  );
}

interface SaveOrOwnNoteProps {
  isOwnUser: boolean;
  changed: boolean;
  pending: boolean;
  onClick: () => void;
}

// The caller's own status can't be changed here, so it gets a note instead of a Save button
function SaveOrOwnNote({ isOwnUser, changed, pending, onClick }: SaveOrOwnNoteProps) {
  if (isOwnUser) {
    return <p className="text-sm text-gray-600">You can't change your own status.</p>;
  }
  let label = 'Save status';
  if (pending) {
    label = 'Saving…';
  }
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!changed || pending}
      className={PRIMARY_BUTTON}
    >
      {label}
    </button>
  );
}

interface CloseQuestionProps {
  show: boolean;
  username: string;
  status: UserStatus;
  pending: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function CloseQuestion({
  show,
  username,
  status,
  pending,
  onConfirm,
  onCancel,
}: CloseQuestionProps) {
  if (!show) {
    return null;
  }
  let confirmLabel = 'Change status';
  if (pending) {
    confirmLabel = 'Saving…';
  }
  return (
    <ConfirmDialog
      title="Close the account"
      message={`Change ${username} to ${status}? They will be logged out of every console and cannot log in until activated again.`}
      confirmLabel={confirmLabel}
      pending={pending}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

// Not changed, or only partly applied: the message says which; nothing to retry from here
function SyncFailedNotice({ message }: { message: string | null }) {
  if (message === null) {
    return null;
  }
  return <SyncFailedBanner message={message} />;
}

function SavedMessage({ show }: { show: boolean }) {
  if (!show) {
    return null;
  }
  return (
    <p role="status" className="mt-3 text-sm font-medium text-green-700">
      Saved.
    </p>
  );
}
