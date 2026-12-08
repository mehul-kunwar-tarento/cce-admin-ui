import type { KeyboardEvent } from 'react';
import { DANGER_BUTTON, SECONDARY_BUTTON } from './formStyles';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string; // e.g. "Delete", or "Deleting…" while waiting
  cancelLabel?: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

// A question on top of the page. Cancel has the focus, so Enter alone never confirms.
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  cancelLabel = 'Cancel',
  pending = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  function cancelOnEscape(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape' && !pending) {
      onCancel();
    }
  }

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/30">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onKeyDown={cancelOnEscape}
        // Lines break normally here, even when the dialog sits inside a row that keeps its buttons on one line
        className="w-[28rem] whitespace-normal rounded-lg bg-white p-5 shadow-lg"
      >
        <h2 id="confirm-title" className="text-base font-semibold text-gray-900">
          {title}
        </h2>
        <p id="confirm-message" className="mt-2 text-sm text-gray-700">
          {message}
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button
            type="button"
            autoFocus
            onClick={onCancel}
            disabled={pending}
            className={SECONDARY_BUTTON}
          >
            {cancelLabel}
          </button>
          <button type="button" onClick={onConfirm} disabled={pending} className={DANGER_BUTTON}>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
