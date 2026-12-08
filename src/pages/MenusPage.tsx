import { useState } from 'react';
import type { MenuItem } from '../api/types';
import { MenuForm } from '../components/menus/MenuForm';
import { MenuNoteBox } from '../components/menus/MenuNoteBox';
import type { MenuNote } from '../components/menus/MenuNoteBox';
import { MenuRowActions } from '../components/menus/MenuRowActions';
import { MenuTree } from '../components/menus/MenuTree';
import { ConfirmDialog } from '../components/shared/ConfirmDialog';
import { PRIMARY_BUTTON } from '../components/shared/formStyles';
import { QueryState } from '../components/shared/QueryState';
import { useMenuTree } from '../hooks/useMenuTree';

const HINT = "A menu here describes an insights-ui screen. Adding one doesn't create the screen.";

// What the form shows: menu null when adding, or a copy of the menu taken when Edit was clicked
interface FormTarget {
  menu: MenuItem | null;
}

export function MenusPage() {
  const menuTree = useMenuTree();
  const [note, setNote] = useState<MenuNote>(null);
  const [open, setOpen] = useState<FormTarget | null>(null); // null: the form is closed
  const [formChanged, setFormChanged] = useState(false);
  // Waiting for an answer to "Leave without saving?" before opening this one
  const [askingFor, setAskingFor] = useState<FormTarget | null>(null);

  // Unsaved edits in the open form → ask first
  function openForm(next: FormTarget) {
    if (formChanged) {
      setAskingFor(next);
      return;
    }
    showForm(next);
  }

  function showForm(next: FormTarget) {
    setNote(null);
    setAskingFor(null);
    setFormChanged(false);
    setOpen(next);
  }

  function closeForm() {
    setFormChanged(false);
    setOpen(null);
  }

  function saved() {
    closeForm();
    setNote({ kind: 'done', text: 'Saved.' });
  }

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Menus</h1>
        <p className="mt-1 text-sm text-gray-500">The screens of insights-ui.</p>
      </div>
      <p className="text-sm text-gray-700">
        <span aria-hidden="true">ⓘ </span>
        {HINT}
      </p>
      <MenuNoteBox note={note} />
      <QueryState query={menuTree} forbiddenAction="view menus">
        {(tree) => (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => openForm({ menu: null })}
                className={PRIMARY_BUTTON}
              >
                + Add menu
              </button>
            </div>
            <OpenMenuForm
              open={open}
              tree={tree}
              onSaved={saved}
              onCancel={closeForm}
              onChangedChange={setFormChanged}
            />
            <MenuTree
              tree={tree}
              actions={(menu) => (
                <MenuRowActions
                  menu={menu}
                  isOpenInForm={isOpenInForm(open, menu)}
                  onEdit={() => openForm({ menu: menu })}
                  onNote={setNote}
                />
              )}
            />
          </div>
        )}
      </QueryState>
      <SwitchQuestion
        askingFor={askingFor}
        onStay={() => setAskingFor(null)}
        onLeave={showForm}
      />
    </section>
  );
}

interface OpenMenuFormProps {
  open: FormTarget | null;
  tree: MenuItem[];
  onSaved: () => void;
  onCancel: () => void;
  onChangedChange: (changed: boolean) => void;
}

// A new key for each menu, so opening another one starts a fresh form
function OpenMenuForm({ open, tree, onSaved, onCancel, onChangedChange }: OpenMenuFormProps) {
  if (open === null) {
    return null;
  }
  return (
    <MenuForm
      key={formKey(open.menu)}
      menu={open.menu}
      tree={tree}
      onSaved={onSaved}
      onCancel={onCancel}
      onChangedChange={onChangedChange}
    />
  );
}

function formKey(menu: MenuItem | null): string {
  if (menu === null) {
    return 'new';
  }
  return menu.id;
}

function isOpenInForm(open: FormTarget | null, menu: MenuItem): boolean {
  if (open === null || open.menu === null) {
    return false;
  }
  return open.menu.id === menu.id;
}

interface SwitchQuestionProps {
  askingFor: FormTarget | null;
  onStay: () => void;
  onLeave: (next: FormTarget) => void;
}

// The same question as when leaving the page, for opening another menu in the form
function SwitchQuestion({ askingFor, onStay, onLeave }: SwitchQuestionProps) {
  if (askingFor === null) {
    return null;
  }
  return (
    <ConfirmDialog
      title="Unsaved changes"
      message="You have unsaved changes on the menu form. Leave without saving?"
      cancelLabel="Stay"
      confirmLabel="Leave"
      onCancel={onStay}
      onConfirm={() => onLeave(askingFor)}
    />
  );
}
