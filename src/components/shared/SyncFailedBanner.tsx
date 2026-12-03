export interface SyncAction {
  label: string; // e.g. "Re-sync" or, while waiting, "Syncing…"
  onClick: () => void;
  disabled?: boolean;
}

interface SyncFailedBannerProps {
  message: string;
  action?: SyncAction;
}

// A Keycloak or gateway step failed. The server's message says what was saved and what to do,
// so it is shown word for word.
export function SyncFailedBanner({ message, action }: SyncFailedBannerProps) {
  return (
    <div
      role="alert"
      className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <p className="font-semibold">Keycloak or gateway step failed</p>
      <p className="mt-1">{message}</p>
      <ActionButton action={action} />
    </div>
  );
}

function ActionButton({ action }: { action?: SyncAction }) {
  if (action === undefined) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={action.onClick}
      disabled={action.disabled}
      className="mt-3 rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-50"
    >
      {action.label}
    </button>
  );
}
