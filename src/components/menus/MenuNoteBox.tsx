import { FormError } from '../shared/FormError';

// What the last row button did, shown above the table
export type MenuNote =
  | { kind: 'done'; text: string }
  | { kind: 'error'; label: string; error: Error }
  | null;

// A menu save has no Keycloak or gateway step, so a failure is never the sync banner
export function MenuNoteBox({ note }: { note: MenuNote }) {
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
      <p className="text-sm font-medium text-gray-700">{note.label}:</p>
      <FormError error={note.error} forbiddenAction="change menus" />
    </div>
  );
}
