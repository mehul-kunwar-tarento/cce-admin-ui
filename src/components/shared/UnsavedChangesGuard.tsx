import { useBlocker } from 'react-router-dom';
import { ConfirmDialog } from './ConfirmDialog';

interface UnsavedChangesGuardProps {
  when: boolean; // there are unsaved changes
  tabName: string; // e.g. "Menus"
}

// Asks before any move to another address while there are unsaved changes
export function UnsavedChangesGuard({ when, tabName }: UnsavedChangesGuardProps) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => {
    return when && currentLocation.pathname !== nextLocation.pathname;
  });

  if (blocker.state !== 'blocked') {
    return null;
  }
  return (
    <ConfirmDialog
      title="Unsaved changes"
      message={`You have unsaved changes on ${tabName}. Leave without saving?`}
      cancelLabel="Stay"
      confirmLabel="Leave"
      onCancel={() => blocker.reset()}
      onConfirm={() => blocker.proceed()}
    />
  );
}
