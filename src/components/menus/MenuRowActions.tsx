import { useState } from 'react';
import type { MenuItem } from '../../api/types';
import { useMenuTree, useUpdateMenu } from '../../hooks/useMenuTree';
import { ConfirmDialog } from '../shared/ConfirmDialog';
import { SECONDARY_BUTTON } from '../shared/formStyles';
import { findInTree, requestOf } from './menuItems';
import type { MenuNote } from './MenuNoteBox';

interface MenuRowActionsProps {
  menu: MenuItem; // as drawn; read again from the server before anything is sent
  onNote: (note: MenuNote) => void;
}

// A row's Deactivate / Activate: the whole menu is sent with only isActive changed
export function MenuRowActions({ menu, onNote }: MenuRowActionsProps) {
  const menuTree = useMenuTree();
  const updateMenu = useUpdateMenu();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false); // reading the tree again, then saving

  async function setActive(isActive: boolean) {
    onNote(null);
    setBusy(true);
    try {
      const fresh = await freshCopy();
      await updateMenu.mutateAsync({
        id: menu.id,
        menu: { ...requestOf(fresh), isActive: isActive },
      });
      onNote({ kind: 'done', text: `${fresh.label} ${doneWord(isActive)}.` });
    } catch (error) {
      onNote({ kind: 'error', label: menu.label, error: error as Error });
    }
    setBusy(false);
    setAsking(false);
  }

  // The menu as the server has it now, so another admin's edit since this page loaded is not
  // undone. A menu no longer in the tree is sent as drawn, and the server's 404 says so
  async function freshCopy(): Promise<MenuItem> {
    const result = await menuTree.refetch();
    if (result.isError) {
      throw result.error;
    }
    if (result.data === undefined) {
      return menu;
    }
    const found = findInTree(result.data, menu.id);
    if (found === undefined) {
      return menu;
    }
    return found;
  }

  if (!menu.isActive) {
    let label = 'Activate';
    if (busy) {
      label = 'Activating…';
    }
    return (
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setActive(true)}
          disabled={busy}
          aria-label={`Activate ${menu.label}`}
          className={SECONDARY_BUTTON}
        >
          {label}
        </button>
      </div>
    );
  }
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={() => setAsking(true)}
        disabled={busy}
        aria-label={`Deactivate ${menu.label}`}
        className={SECONDARY_BUTTON}
      >
        Deactivate
      </button>
      <DeactivateQuestion
        show={asking}
        menu={menu}
        busy={busy}
        onConfirm={() => setActive(false)}
        onCancel={() => setAsking(false)}
      />
    </div>
  );
}

interface DeactivateQuestionProps {
  show: boolean;
  menu: MenuItem;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

function DeactivateQuestion({ show, menu, busy, onConfirm, onCancel }: DeactivateQuestionProps) {
  if (!show) {
    return null;
  }
  let confirmLabel = 'Deactivate';
  if (busy) {
    confirmLabel = 'Deactivating…';
  }
  return (
    <ConfirmDialog
      title="Deactivate menu"
      message={deactivateQuestion(menu)}
      confirmLabel={confirmLabel}
      pending={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

// A NAV with DETAILs takes them out of every sidebar too
function deactivateQuestion(menu: MenuItem): string {
  if (menu.children.length > 0) {
    return `Deactivate ${menu.label}? It disappears from the insights-ui sidebar of every role that has it, and its DETAIL menus too. Role settings are kept; you can activate it again.`;
  }
  return `Deactivate ${menu.label}? It disappears from the insights-ui sidebar of every role that has it. Role settings are kept; you can activate it again.`;
}

function doneWord(isActive: boolean): string {
  if (isActive) {
    return 'activated';
  }
  return 'deactivated';
}
