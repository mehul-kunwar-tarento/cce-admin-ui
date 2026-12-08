import { useState } from 'react';
import { useForm } from 'react-hook-form';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import type { CreateUserRequest } from '../api/types';
import { FieldError } from '../components/shared/FieldError';
import { FormError } from '../components/shared/FormError';
import {
  INPUT,
  LABEL,
  PRIMARY_BUTTON,
  SECONDARY_BUTTON,
} from '../components/shared/formStyles';
import { SyncFailedBanner } from '../components/shared/SyncFailedBanner';
import { UnsavedChangesGuard } from '../components/shared/UnsavedChangesGuard';
import { RolePicker } from '../components/users/RolePicker';
import type { UserPageNote } from '../components/users/userPageNote';
import { useCreateUser } from '../hooks/useUsers';
import { trimLikeServer } from '../schemas/serverText';
import { createUserSchema } from '../schemas/user';
import type { CreateUserValues } from '../schemas/user';

const EMPTY_FORM: CreateUserValues = {
  username: '',
  email: '',
  firstName: '',
  lastName: '',
  facilityScope: '',
  roleIds: [],
};

// Navigate moves again whenever it gets a new state object, so it always gets this same one
const CREATED_NOTE: UserPageNote = { created: true };

export function NewUserPage() {
  const createUser = useCreateUser();
  const form = useForm<CreateUserValues>({
    resolver: zodResolver(createUserSchema),
    defaultValues: EMPTY_FORM,
  });
  const errors = form.formState.errors;
  const [createdId, setCreatedId] = useState<string | null>(null);
  const [syncFailed, setSyncFailed] = useState<string | null>(null);
  const [formError, setFormError] = useState<Error | null>(null);

  async function create(values: CreateUserValues) {
    setSyncFailed(null);
    setFormError(null);
    try {
      const created = await createUser.mutateAsync(toCreateRequest(values));
      setCreatedId(created.id);
    } catch (error) {
      showCreateError(error as Error);
    }
  }

  // Nothing was created in any of these, so what was typed stays
  function showCreateError(error: Error) {
    if (error instanceof ApiError && error.code === 'EMAIL_IN_USE') {
      form.setError('email', { message: error.message });
      return;
    }
    if (error instanceof ApiError && error.code === 'USERNAME_IN_USE') {
      form.setError('username', { message: error.message });
      return;
    }
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      setSyncFailed(error.message);
      return;
    }
    setFormError(error);
  }

  // Created: the form (and its leave question) goes away, then the user's page opens
  if (createdId !== null) {
    return <Navigate to={`/users/${createdId}`} replace state={CREATED_NOTE} />;
  }

  return (
    <section className="max-w-3xl">
      <Link to="/users" className="text-sm text-blue-700 hover:underline">
        ← Users
      </Link>
      <h1 className="mt-3 text-xl font-semibold text-gray-900">New user</h1>
      <form
        onSubmit={form.handleSubmit(create)}
        noValidate
        className="mt-4 space-y-4 rounded-md border border-gray-200 bg-white p-4"
      >
        <FormError error={formError} forbiddenAction="create users" />
        <SyncFailedNotice message={syncFailed} />
        <TextField
          id="new-username"
          label="Username *"
          hint="3–255 characters. Saved in lowercase. Can never be changed."
          registration={form.register('username')}
          error={errors.username?.message}
        />
        <TextField
          id="new-email"
          label="Email *"
          hint="Saved in lowercase."
          registration={form.register('email')}
          error={errors.email?.message}
        />
        <TextField
          id="new-first-name"
          label="First name *"
          registration={form.register('firstName')}
          error={errors.firstName?.message}
        />
        <TextField
          id="new-last-name"
          label="Last name *"
          registration={form.register('lastName')}
          error={errors.lastName?.message}
        />
        <TextField
          id="new-facility"
          label="Facility scope"
          hint="Optional, e.g. KE-002."
          registration={form.register('facilityScope')}
        />
        <fieldset>
          <legend className={LABEL}>Roles *</legend>
          <div className="mt-2">
            <RolePicker registration={form.register('roleIds')} describedBy="new-roles-error" />
          </div>
          <FieldError id="new-roles-error" message={errors.roleIds?.message} />
        </fieldset>
        <p className="text-xs text-gray-500">No password: the user sets one from the reset email.</p>
        <div className="flex justify-end gap-2">
          <Link to="/users" className={SECONDARY_BUTTON}>
            Cancel
          </Link>
          <button type="submit" disabled={createUser.isPending} className={PRIMARY_BUTTON}>
            {submitLabel(createUser.isPending)}
          </button>
        </div>
      </form>
      <UnsavedChangesGuard when={form.formState.isDirty} tabName="New user" />
    </section>
  );
}

interface TextFieldProps {
  id: string;
  label: string;
  hint?: string;
  registration: UseFormRegisterReturn;
  error?: string;
}

// A label, the box, an optional hint and the message under it
function TextField({ id, label, hint, registration, error }: TextFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        {...registration}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={`${id}-hint ${id}-error`}
        className={INPUT}
      />
      <Hint id={`${id}-hint`} text={hint} />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function Hint({ id, text }: { id: string; text?: string }) {
  if (text === undefined) {
    return null;
  }
  return (
    <p id={id} className="mt-1 text-xs text-gray-500">
      {text}
    </p>
  );
}

// Nothing was created (or an operator must remove a leftover account): nothing to retry from here
function SyncFailedNotice({ message }: { message: string | null }) {
  if (message === null) {
    return null;
  }
  return <SyncFailedBanner message={message} />;
}

function submitLabel(pending: boolean): string {
  if (pending) {
    return 'Creating…';
  }
  return 'Create user';
}

// Username, email and names as typed (the server cleans them); facility trimmed, left out when blank
function toCreateRequest(values: CreateUserValues): CreateUserRequest {
  const request: CreateUserRequest = {
    username: values.username,
    email: values.email,
    firstName: values.firstName,
    lastName: values.lastName,
    roleIds: values.roleIds,
  };
  const facility = trimLikeServer(values.facilityScope);
  if (facility !== '') {
    request.facilityScope = facility;
  }
  return request;
}
