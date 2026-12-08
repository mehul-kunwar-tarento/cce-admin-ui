import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '../../api/client';
import type { User, UserRoleRef } from '../../api/types';
import { useChangeUserRoles } from '../../hooks/useUsers';
import { userRolesSchema } from '../../schemas/user';
import type { UserRolesValues } from '../../schemas/user';
import { FieldError } from '../shared/FieldError';
import { FormError } from '../shared/FormError';
import { PRIMARY_BUTTON } from '../shared/formStyles';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';
import { RolePicker } from './RolePicker';

interface UserRolesBoxProps {
  user: User;
  isOwnUser: boolean; // known from /me; false when /me failed, so the server decides
  onDirtyChange: (box: string, dirty: boolean) => void;
}

// The user's full set of roles; Save sends every ticked role, not only the changes
export function UserRolesBox({ user, isOwnUser, onDirtyChange }: UserRolesBoxProps) {
  const changeRoles = useChangeUserRoles();
  const form = useForm<UserRolesValues>({
    resolver: zodResolver(userRolesSchema),
    // Read once: later reads of the user leave the ticks alone
    defaultValues: { roleIds: idsOf(user.roles) },
  });
  const ticked = useWatch({ control: form.control, name: 'roleIds' });
  // This box's own starting point: the roles it was opened with, or its last save's answer
  const changed = !sameIds(ticked, form.formState.defaultValues?.roleIds);
  const [saved, setSaved] = useState(false);
  const [syncFailed, setSyncFailed] = useState<string | null>(null);
  const [boxError, setBoxError] = useState<Error | null>(null);

  useEffect(() => {
    onDirtyChange('Roles', changed);
  }, [changed, onDirtyChange]);

  async function save(values: UserRolesValues) {
    setSaved(false);
    setSyncFailed(null);
    setBoxError(null);
    try {
      const updated = await changeRoles.mutateAsync({ id: user.id, roleIds: values.roleIds });
      form.reset({ roleIds: idsOf(updated.roles) });
      setSaved(true);
    } catch (error) {
      showSaveError(error as Error);
    }
  }

  // The user record is as it was in each of these, so the ticks stay
  function showSaveError(error: Error) {
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      setSyncFailed(error.message);
      return;
    }
    setBoxError(error);
  }

  return (
    <section
      aria-labelledby="roles-heading"
      className="rounded-md border border-gray-200 bg-white p-4"
    >
      <h2 id="roles-heading" className="text-base font-semibold text-gray-900">
        Roles
      </h2>
      <form onSubmit={form.handleSubmit(save)} noValidate className="mt-3 space-y-3">
        <FormError error={boxError} forbiddenAction="change users' roles" />
        <SyncFailedNotice message={syncFailed} />
        <RolePicker
          registration={form.register('roleIds')}
          disabled={isOwnUser}
          describedBy="roles-box-error"
        />
        <FieldError id="roles-box-error" message={form.formState.errors.roleIds?.message} />
        <SaveOrOwnNote
          isOwnUser={isOwnUser}
          changed={changed}
          pending={changeRoles.isPending}
        />
      </form>
      <SavedMessage show={saved && !changed} />
    </section>
  );
}

function idsOf(roles: UserRoleRef[]): string[] {
  const ids: string[] = [];
  for (const role of roles) {
    ids.push(role.id);
  }
  return ids;
}

// The same roles, whatever the order
function sameIds(a: (string | undefined)[] | undefined, b: (string | undefined)[] | undefined) {
  const first = new Set(a);
  const second = new Set(b);
  if (first.size !== second.size) {
    return false;
  }
  for (const id of first) {
    if (!second.has(id)) {
      return false;
    }
  }
  return true;
}

interface SaveOrOwnNoteProps {
  isOwnUser: boolean;
  changed: boolean;
  pending: boolean;
}

// The caller's own roles can't be changed here, so they get a note instead of a Save button
function SaveOrOwnNote({ isOwnUser, changed, pending }: SaveOrOwnNoteProps) {
  if (isOwnUser) {
    return <p className="text-sm text-gray-600">You can't change your own roles.</p>;
  }
  let label = 'Save roles';
  if (pending) {
    label = 'Saving…';
  }
  return (
    <button type="submit" disabled={!changed || pending} className={PRIMARY_BUTTON}>
      {label}
    </button>
  );
}

// Not changed, or only partly in Keycloak: the message says which; nothing to retry from here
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
