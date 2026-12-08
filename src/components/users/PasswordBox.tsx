import { useState } from 'react';
import { ApiError } from '../../api/client';
import type { User } from '../../api/types';
import { useResetPassword } from '../../hooks/useUsers';
import { FormError } from '../shared/FormError';
import { SECONDARY_BUTTON } from '../shared/formStyles';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';

// What the last Send did
type Note =
  | { kind: 'sent' }
  | { kind: 'syncFailed'; message: string }
  | { kind: 'error'; error: Error }
  | null;

// No password passes through here: Keycloak emails the user a link to set one
export function PasswordBox({ user }: { user: User }) {
  const resetPassword = useResetPassword();
  const [note, setNote] = useState<Note>(null);

  async function send() {
    setNote(null);
    try {
      await resetPassword.mutateAsync(user.id);
      setNote({ kind: 'sent' });
    } catch (error) {
      showSendError(error as Error);
    }
  }

  function showSendError(error: Error) {
    if (error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED') {
      setNote({ kind: 'syncFailed', message: error.message });
      return;
    }
    setNote({ kind: 'error', error: error });
  }

  return (
    <section
      aria-labelledby="password-heading"
      className="rounded-md border border-gray-200 bg-white p-4"
    >
      <h2 id="password-heading" className="text-base font-semibold text-gray-900">
        Password
      </h2>
      <div className="mt-2 flex items-center justify-between gap-4">
        <p className="text-sm text-gray-600">
          Sends Keycloak's set-password email to {user.email}.
        </p>
        {/* The tooltip is on the wrapper: a disabled button ignores the mouse in some browsers */}
        <span title={notActiveTip(user)}>
          <button
            type="button"
            onClick={send}
            disabled={user.status !== 'ACTIVE' || resetPassword.isPending}
            className={SECONDARY_BUTTON}
          >
            {sendLabel(resetPassword.isPending)}
          </button>
        </span>
      </div>
      <div className="mt-3">
        <SendNote note={note} email={user.email} />
      </div>
    </section>
  );
}

function notActiveTip(user: User): string | undefined {
  if (user.status === 'ACTIVE') {
    return undefined;
  }
  return 'Activate the user first.';
}

function sendLabel(pending: boolean): string {
  if (pending) {
    return 'Sending…';
  }
  return 'Send reset email';
}

function SendNote({ note, email }: { note: Note; email: string }) {
  if (note === null) {
    return null;
  }
  if (note.kind === 'sent') {
    return (
      <p role="status" className="text-sm font-medium text-green-700">
        Password reset email sent to {email}.
      </p>
    );
  }
  if (note.kind === 'syncFailed') {
    // The email was not sent; nothing was saved, so no button
    return <SyncFailedBanner message={note.message} />;
  }
  return <FormError error={note.error} forbiddenAction="reset passwords" />;
}
