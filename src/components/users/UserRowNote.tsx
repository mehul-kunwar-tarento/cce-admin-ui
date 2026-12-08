import { FormError } from '../shared/FormError';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';

// What the last row button did, shown above the table
export type RowNote =
  | { kind: 'done'; text: string }
  | { kind: 'syncFailed'; username: string; message: string }
  | { kind: 'error'; username: string; error: Error; forbiddenAction: string }
  | null;

type FailureNote = Exclude<RowNote, null | { kind: 'done' }>;

export function UserRowNote({ note }: { note: RowNote }) {
  if (note === null) {
    return null;
  }
  if (note.kind === 'done') {
    return (
      <p role="status" className="text-sm font-medium text-green-700">
        {note.text}
      </p>
    );
  }
  return (
    <div className="space-y-1">
      <p className="text-sm font-medium text-gray-700">{note.username}:</p>
      <FailureBody note={note} />
    </div>
  );
}

// A users 502 saved nothing (or only in Keycloak), so the banner has no button
function FailureBody({ note }: { note: FailureNote }) {
  if (note.kind === 'syncFailed') {
    return <SyncFailedBanner message={note.message} />;
  }
  return <FormError error={note.error} forbiddenAction={note.forbiddenAction} />;
}
