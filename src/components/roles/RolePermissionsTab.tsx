import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import type { PermissionInput } from '../../api/types';
import { useRolePermissions, useSavePermissions } from '../../hooks/useRolePermissions';
import { useRole, useSyncRole } from '../../hooks/useRoles';
import { FormError } from '../shared/FormError';
import { SECONDARY_BUTTON } from '../shared/formStyles';
import { QueryState } from '../shared/QueryState';
import { SyncFailedBanner } from '../shared/SyncFailedBanner';
import { PermissionsTable } from './PermissionsTable';

const UNSAVED_EDITS_TIP = 'Syncs the saved permissions, not your unsaved edits.';

// What the last Save or Re-sync said. It lives here, so it stays while the table is redrawn.
type Note =
  | { kind: 'saved' }
  | { kind: 'synced' }
  | { kind: 'syncFailed'; message: string }
  | { kind: 'error'; error: Error; forbiddenAction: string }
  | null;

export function RolePermissionsTab() {
  const { id = '' } = useParams();
  const role = useRole(id);
  const permissions = useRolePermissions(id);
  const savePermissions = useSavePermissions();
  const syncRole = useSyncRole();
  const [note, setNote] = useState<Note>(null);
  // Goes up after each save, once the rows have been read again; the table is then drawn fresh
  // from them. Any other read (e.g. when the network comes back) leaves the table and its edits.
  const [version, setVersion] = useState(0);

  async function save(rows: PermissionInput[]) {
    setNote(null);
    try {
      await savePermissions.mutateAsync({ roleId: id, permissions: rows });
      setNote({ kind: 'saved' });
      setVersion((old) => old + 1);
    } catch (error) {
      showSaveError(error as Error);
    }
  }

  function showSaveError(error: Error) {
    if (isSyncFailure(error)) {
      // The rows are saved; only the gateway is behind. The table restarts from the saved rows.
      setNote({ kind: 'syncFailed', message: error.message });
      setVersion((old) => old + 1);
      return;
    }
    // Nothing was saved: the edits stay so they can be fixed
    setNote({ kind: 'error', error: error, forbiddenAction: "change this role's permissions" });
  }

  async function resync() {
    try {
      await syncRole.mutateAsync(id);
      setNote({ kind: 'synced' });
    } catch (error) {
      showSyncError(error as Error);
    }
  }

  function showSyncError(error: Error) {
    if (isSyncFailure(error)) {
      setNote({ kind: 'syncFailed', message: error.message });
      return;
    }
    setNote({ kind: 'error', error: error, forbiddenAction: 'sync this role' });
  }

  // An old "done" note would read as if the new edits were saved too
  function clearDoneNote() {
    if (note !== null && (note.kind === 'saved' || note.kind === 'synced')) {
      setNote(null);
    }
  }

  const busy = savePermissions.isPending || syncRole.isPending;

  function resyncButton(changed: boolean) {
    return (
      <ResyncButton changed={changed} syncing={syncRole.isPending} busy={busy} onClick={resync} />
    );
  }

  return (
    <QueryState query={role} forbiddenAction="view this role">
      {(found) => (
        <QueryState query={permissions} forbiddenAction="view this role's permissions">
          {(loaded) => (
            <div className="space-y-3">
              <ErrorNote note={note} />
              <PermissionsTable
                key={version}
                role={found}
                loaded={loaded}
                saving={savePermissions.isPending}
                syncing={syncRole.isPending}
                onSave={save}
                onEdit={clearDoneNote}
                syncButton={resyncButton}
              />
              <ResultNote
                note={note}
                syncing={syncRole.isPending}
                busy={busy}
                onResync={resync}
              />
            </div>
          )}
        </QueryState>
      )}
    </QueryState>
  );
}

function isSyncFailure(error: Error): error is ApiError {
  return error instanceof ApiError && error.code === 'KEYCLOAK_SYNC_FAILED';
}

function resyncLabel(syncing: boolean): string {
  if (syncing) {
    return 'Syncing…';
  }
  return 'Re-sync';
}

interface ResyncButtonProps {
  changed: boolean; // unsaved edits in the table
  syncing: boolean;
  busy: boolean; // a Save or a Re-sync is waiting for the server
  onClick: () => void;
}

// Always there, also for a system role and also just to check; it asks nothing
function ResyncButton({ changed, syncing, busy, onClick }: ResyncButtonProps) {
  let tip: string | undefined = undefined;
  if (changed) {
    tip = UNSAVED_EDITS_TIP;
  }
  return (
    <button
      type="button"
      title={tip}
      onClick={onClick}
      disabled={busy}
      className={SECONDARY_BUTTON}
    >
      {resyncLabel(syncing)}
    </button>
  );
}

// A failure that saved nothing, shown above the table
function ErrorNote({ note }: { note: Note }) {
  if (note === null || note.kind !== 'error') {
    return null;
  }
  return <FormError error={note.error} forbiddenAction={note.forbiddenAction} />;
}

interface ResultNoteProps {
  note: Note;
  syncing: boolean;
  busy: boolean;
  onResync: () => void;
}

// What a Save or Re-sync did, shown under the table
function ResultNote({ note, syncing, busy, onResync }: ResultNoteProps) {
  if (note === null || note.kind === 'error') {
    return null;
  }
  if (note.kind === 'syncFailed') {
    return (
      <SyncFailedBanner
        message={note.message}
        action={{ label: resyncLabel(syncing), onClick: onResync, disabled: busy }}
      />
    );
  }
  let text = '✓ Synced.';
  if (note.kind === 'saved') {
    text = '✓ Saved and synced.';
  }
  return (
    <p role="status" className="text-sm font-medium text-green-700">
      {text}
    </p>
  );
}
