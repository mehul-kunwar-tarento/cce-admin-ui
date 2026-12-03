import { useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { InformationCircleIcon } from '@heroicons/react/24/outline';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { UseMutationResult } from '@tanstack/react-query';
import { ApiError } from '../../api/client';
import type { CreateRoleRequest, Role } from '../../api/types';
import { useAllRoles, useCreateRole, useSyncRole } from '../../hooks/useRoles';
import { createRoleSchema } from '../../schemas/role';
import type { CreateRoleValues } from '../../schemas/role';
import { ErrorNotice } from '../shared/ErrorNotice';
import { FieldError } from '../shared/FieldError';
import { FormError } from '../shared/FormError';
import { INPUT, LABEL, PRIMARY_BUTTON } from '../shared/formStyles';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';
import type { SyncAction } from '../shared/SyncFailedBanner';

const NAME_WARNING = 'The name can never be changed. It is used in Keycloak and the gateway.';
const EMPTY_FORM: CreateRoleValues = { name: '', displayName: '', description: '' };

// A role that was saved, but whose Keycloak and gateway step failed
interface NotSynced {
  roleName: string;
  message: string;
}

export function CreateRoleForm() {
  const createRole = useCreateRole();
  const form = useForm<CreateRoleValues>({
    resolver: zodResolver(createRoleSchema),
    defaultValues: EMPTY_FORM,
  });
  const errors = form.formState.errors;
  const [createdName, setCreatedName] = useState<string | null>(null);
  const [notSynced, setNotSynced] = useState<NotSynced | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);

  async function create(values: CreateRoleValues) {
    setCreatedName(null);
    setNotSynced(null);
    setFormError(null);
    try {
      const role = await createRole.mutateAsync(toCreateRequest(values));
      setCreatedName(role.name);
      form.reset(EMPTY_FORM);
    } catch (error) {
      showCreateError(error as Error, values.name);
    }
  }

  function showCreateError(error: Error, name: string) {
    if (error instanceof ApiError && error.code === 'DUPLICATE_ROLE_NAME') {
      form.setError('name', { message: error.message });
      return;
    }
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      // The role is saved; only Keycloak and the gateway are behind
      setNotSynced({ roleName: name, message: error.message });
      form.reset(EMPTY_FORM);
      return;
    }
    setFormError(error);
  }

  // Typing in any box reaches the form; an old "Role X created." would read as if the new
  // entry was saved too
  function clearCreatedNote() {
    setCreatedName(null);
  }

  // Letters become capitals as they are typed
  const nameField = form.register('name');
  function typeInCapitals(event: ChangeEvent<HTMLInputElement>) {
    toCapitals(event.target);
    nameField.onChange(event);
  }

  return (
    <div className="rounded-md border border-gray-200 bg-white p-4">
      <h2 className="text-base font-semibold text-gray-900">New role</h2>
      <form
        onSubmit={form.handleSubmit(create)}
        onChange={clearCreatedNote}
        noValidate
        className="mt-3 space-y-3"
      >
        <div>
          <div className="flex items-center gap-1">
            <label htmlFor="role-name" className={LABEL}>
              Name
            </label>
            <NameInfo />
          </div>
          <input
            id="role-name"
            {...nameField}
            onChange={typeInCapitals}
            autoComplete="off"
            aria-invalid={errors.name !== undefined}
            aria-describedby="role-name-warning role-name-error"
            className={INPUT}
          />
          <FieldError id="role-name-error" message={errors.name?.message} />
        </div>
        <div>
          <label htmlFor="role-display-name" className={LABEL}>
            Display name
          </label>
          <input
            id="role-display-name"
            {...form.register('displayName')}
            autoComplete="off"
            aria-invalid={errors.displayName !== undefined}
            aria-describedby="role-display-name-error"
            className={INPUT}
          />
          <FieldError id="role-display-name-error" message={errors.displayName?.message} />
        </div>
        <div>
          <label htmlFor="role-description" className={LABEL}>
            Description
          </label>
          <input
            id="role-description"
            {...form.register('description')}
            autoComplete="off"
            className={INPUT}
          />
        </div>
        <FormError error={formError} forbiddenAction="create roles" />
        <button type="submit" disabled={createRole.isPending} className={PRIMARY_BUTTON}>
          {submitLabel(createRole.isPending)}
        </button>
      </form>
      <CreatedMessage name={createdName} />
      <NotSyncedNotice notSynced={notSynced} />
    </div>
  );
}

// The name's warning behind an ⓘ: shown while the pointer is on it or it has keyboard focus.
// The Name box is described by the same text, so a screen reader reads it there too.
function NameInfo() {
  const [open, setOpen] = useState(false);

  function closeOnEscape(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <span className="relative inline-flex">
      <button
        type="button"
        aria-label="About the name"
        aria-describedby="role-name-warning"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={closeOnEscape}
        className="text-gray-400 hover:text-gray-600"
      >
        <InformationCircleIcon aria-hidden="true" className="h-4 w-4" />
      </button>
      <span
        id="role-name-warning"
        role="tooltip"
        hidden={!open}
        className="absolute left-6 top-0 z-10 w-72 rounded-md bg-gray-900 px-2.5 py-1.5 text-xs text-white shadow"
      >
        {NAME_WARNING}
      </span>
    </span>
  );
}

// Upper-cases the box's text and keeps the cursor where it was
function toCapitals(input: HTMLInputElement) {
  const start = input.selectionStart;
  const end = input.selectionEnd;
  input.value = input.value.toUpperCase();
  input.setSelectionRange(start, end);
}

// A blank description is left out; the server stores none
function toCreateRequest(values: CreateRoleValues): CreateRoleRequest {
  const request: CreateRoleRequest = { name: values.name, displayName: values.displayName };
  if (values.description.trim() !== '') {
    request.description = values.description;
  }
  return request;
}

function submitLabel(pending: boolean): string {
  if (pending) {
    return 'Creating…';
  }
  return 'Create role';
}

function CreatedMessage({ name }: { name: string | null }) {
  if (name === null) {
    return null;
  }
  return (
    <p role="status" className="mt-3 text-sm font-medium text-green-700">
      Role {name} created.
    </p>
  );
}

function NotSyncedNotice({ notSynced }: { notSynced: NotSynced | null }) {
  if (notSynced === null) {
    return null;
  }
  return <ResyncBanner roleName={notSynced.roleName} message={notSynced.message} />;
}

// Shown only after a 502. That answer doesn't carry the new role's id, so all roles are read
// to find it by its name, which is unique.
function ResyncBanner({ roleName, message }: NotSynced) {
  const allRoles = useAllRoles();
  const syncRole = useSyncRole();

  if (syncRole.isSuccess) {
    return (
      <p role="status" className="mt-3 text-sm font-medium text-green-700">
        ✓ Synced
      </p>
    );
  }
  const roleId = findRoleId(allRoles.data, roleName);
  return (
    <div className="mt-3 space-y-2">
      <SyncFailedBanner
        message={latestMessage(message, syncRole.error)}
        action={resyncAction(roleId, syncRole)}
      />
      <OtherSyncError error={syncRole.error} />
    </div>
  );
}

function findRoleId(roles: Role[] | undefined, name: string): string | undefined {
  if (roles === undefined) {
    return undefined;
  }
  for (const role of roles) {
    if (role.name === name) {
      return role.id;
    }
  }
  return undefined;
}

function isSyncFailure(error: Error | null): boolean {
  return error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED';
}

// A failed Re-sync has its own message; until then, the one from the create
function latestMessage(createMessage: string, syncError: Error | null): string {
  if (syncError !== null && isSyncFailure(syncError)) {
    return syncError.message;
  }
  return createMessage;
}

// No button until the new role's id is known
function resyncAction(
  roleId: string | undefined,
  syncRole: UseMutationResult<void, Error, string>,
): SyncAction | undefined {
  if (roleId === undefined) {
    return undefined;
  }
  let label = 'Re-sync';
  if (syncRole.isPending) {
    label = 'Syncing…';
  }
  return {
    label: label,
    onClick: () => syncRole.mutate(roleId),
    disabled: syncRole.isPending,
  };
}

// A Re-sync that failed for another reason, e.g. the gateway could not be reached
function OtherSyncError({ error }: { error: Error | null }) {
  if (error === null || isSyncFailure(error)) {
    return null;
  }
  return <ErrorNotice message={error.message} />;
}
