import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '../../api/client';
import type { UpdateUserRequest, User } from '../../api/types';
import { useUpdateUser } from '../../hooks/useUsers';
import { trimLikeServer } from '../../schemas/serverText';
import { updateProfileSchema } from '../../schemas/user';
import type { UpdateProfileValues } from '../../schemas/user';
import { FormError } from '../shared/FormError';
import { LABEL, PRIMARY_BUTTON } from '../shared/formStyles';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';
import { TextField } from '../shared/TextField';

interface ProfileBoxProps {
  user: User;
  onDirtyChange: (box: string, dirty: boolean) => void; // tells the page about unsaved edits
}

export function ProfileBox({ user, onDirtyChange }: ProfileBoxProps) {
  const updateUser = useUpdateUser();
  const form = useForm<UpdateProfileValues>({
    resolver: zodResolver(updateProfileSchema),
    // Read once: later reads of the user (e.g. after another box saves) leave the edits alone
    defaultValues: formValuesOf(user),
  });
  const errors = form.formState.errors;
  const [saved, setSaved] = useState(false);
  const [syncFailed, setSyncFailed] = useState<string | null>(null);
  const [boxError, setBoxError] = useState<Error | null>(null);
  const changed = form.formState.isDirty;

  // After each draw where "changed" flipped, the page learns of it (for its leave question)
  useEffect(() => {
    onDirtyChange('Profile', changed);
  }, [changed, onDirtyChange]);

  async function save(values: UpdateProfileValues) {
    setSaved(false);
    setSyncFailed(null);
    setBoxError(null);
    try {
      const updated = await updateUser.mutateAsync({
        id: user.id,
        profile: toProfileRequest(values),
      });
      // What the server saved is this box's new starting point, so Save turns off again
      form.reset(formValuesOf(updated));
      setSaved(true);
    } catch (error) {
      showSaveError(error as Error);
    }
  }

  // Nothing was saved in the user record in any of these, so the edits stay
  function showSaveError(error: Error) {
    if (error instanceof ApiError && error.code === 'EMAIL_IN_USE') {
      form.setError('email', { message: error.message });
      return;
    }
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      setSyncFailed(error.message);
      return;
    }
    setBoxError(error);
  }

  return (
    <section
      aria-labelledby="profile-heading"
      className="rounded-md border border-gray-200 bg-white p-4"
    >
      <h2 id="profile-heading" className="text-base font-semibold text-gray-900">
        Profile
      </h2>
      <form onSubmit={form.handleSubmit(save)} noValidate className="mt-3 space-y-3">
        <FormError error={boxError} forbiddenAction="change users" />
        <SyncFailedNotice message={syncFailed} />
        <div>
          <p className={LABEL}>Username</p>
          <p className="mt-1 text-sm text-gray-900">
            <span className="font-mono">{user.username}</span>{' '}
            <span className="text-xs text-gray-500">(can't be changed)</span>
          </p>
        </div>
        <TextField
          id="profile-first-name"
          label="First name *"
          registration={form.register('firstName')}
          error={errors.firstName?.message}
        />
        <TextField
          id="profile-last-name"
          label="Last name *"
          registration={form.register('lastName')}
          error={errors.lastName?.message}
        />
        <TextField
          id="profile-email"
          label="Email *"
          hint="Saved in lowercase."
          registration={form.register('email')}
          error={errors.email?.message}
        />
        <TextField
          id="profile-facility"
          label="Facility scope"
          hint="Optional, e.g. KE-002. Empty clears it."
          registration={form.register('facilityScope')}
        />
        <button
          type="submit"
          disabled={!changed || updateUser.isPending}
          className={PRIMARY_BUTTON}
        >
          {saveLabel(updateUser.isPending)}
        </button>
      </form>
      <SavedMessage show={saved && !changed} />
    </section>
  );
}

function formValuesOf(user: User): UpdateProfileValues {
  let facilityScope = '';
  if (user.facilityScope !== null) {
    facilityScope = user.facilityScope;
  }
  return {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    facilityScope: facilityScope,
  };
}

// The whole profile; names and email as typed (the server cleans the email), facility trimmed and
// blank as none, which clears it
function toProfileRequest(values: UpdateProfileValues): UpdateUserRequest {
  let facilityScope: string | null = trimLikeServer(values.facilityScope);
  if (facilityScope === '') {
    facilityScope = null;
  }
  return {
    firstName: values.firstName,
    lastName: values.lastName,
    email: values.email,
    facilityScope: facilityScope,
  };
}

function saveLabel(pending: boolean): string {
  if (pending) {
    return 'Saving…';
  }
  return 'Save profile';
}

// Not changed, or only Keycloak changed: the message says which; nothing to retry from here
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
