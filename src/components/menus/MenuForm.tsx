import { useEffect, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ApiError } from '../../api/client';
import type { MenuItem, MenuRequest } from '../../api/types';
import { useCreateMenu, useUpdateMenu } from '../../hooks/useMenuTree';
import { menuSchema } from '../../schemas/menu';
import type { MenuFormValues } from '../../schemas/menu';
import { FieldError } from '../shared/FieldError';
import { FormError } from '../shared/FormError';
import { INPUT, LABEL, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../shared/formStyles';
import { TextField } from '../shared/TextField';
import { UnsavedChangesGuard } from '../shared/UnsavedChangesGuard';
import {
  formValuesOf,
  navParents,
  newMenuValues,
  requestFromForm,
  sameRequest,
  suggestedOrder,
} from './menuItems';

interface MenuFormProps {
  menu: MenuItem | null; // a copy taken when Edit was clicked; null adds a new menu
  tree: MenuItem[]; // for the Parent list and the suggested order
  onSaved: () => void;
  onCancel: () => void;
  onChangedChange: (changed: boolean) => void; // tells the page about unsaved edits
}

// One form for adding a menu and for editing one; an edit sends the complete menu
export function MenuForm({ menu, tree, onSaved, onCancel, onChangedChange }: MenuFormProps) {
  const adding = menu === null;
  const createMenu = useCreateMenu();
  const updateMenu = useUpdateMenu();
  // Copied once: a later read of the tree leaves the edits alone
  const [start] = useState(() => startValues(menu, tree));
  const form = useForm<MenuFormValues>({
    resolver: zodResolver(menuSchema),
    defaultValues: start,
  });
  const errors = form.formState.errors;
  // Every field has a start value, so none is missing
  const current = useWatch({ control: form.control }) as MenuFormValues;
  const changed = !sameRequest(requestFromForm(current), requestFromForm(start));
  const [orderTyped, setOrderTyped] = useState(false);
  const [formError, setFormError] = useState<Error | null>(null);
  const saving = createMenu.isPending || updateMenu.isPending;

  useEffect(() => {
    onChangedChange(changed);
  }, [changed, onChangedChange]);

  // A new menu's order follows its type and parent until the admin types one
  useEffect(() => {
    if (!adding || orderTyped) {
      return;
    }
    form.setValue('sortOrder', suggestedOrder(tree, current.type, current.parentId));
  }, [adding, orderTyped, tree, current.type, current.parentId, form]);

  async function save(values: MenuFormValues) {
    setFormError(null);
    try {
      await send(requestFromForm(values));
      onSaved();
    } catch (error) {
      showSaveError(error as Error);
    }
  }

  async function send(request: MenuRequest) {
    if (menu === null) {
      await createMenu.mutateAsync(request);
      return;
    }
    await updateMenu.mutateAsync({ id: menu.id, menu: request });
  }

  // Nothing was saved in any of these, so the edits stay
  function showSaveError(error: Error) {
    if (error instanceof ApiError && error.code === 'DUPLICATE_MENU_KEY') {
      form.setError('key', { message: error.message });
      return;
    }
    setFormError(error);
  }

  const keyField = form.register('key');
  function typeKeyInLowercase(event: ChangeEvent<HTMLInputElement>) {
    toLowercase(event.target);
    keyField.onChange(event);
  }

  const orderField = form.register('sortOrder', { valueAsNumber: true });
  function typeOrder(event: ChangeEvent<HTMLInputElement>) {
    setOrderTyped(true);
    orderField.onChange(event);
  }

  return (
    <section
      aria-labelledby="menu-form-heading"
      className="rounded-md border border-gray-200 bg-white p-4"
    >
      <h2 id="menu-form-heading" className="text-base font-semibold text-gray-900">
        {formTitle(menu)}
      </h2>
      <form onSubmit={form.handleSubmit(save)} noValidate className="mt-3 space-y-3">
        <FormError error={formError} forbiddenAction="change menus" />
        <fieldset disabled={saving} className="space-y-3">
          <KeyField
            menu={menu}
            registration={keyField}
            onChange={typeKeyInLowercase}
            error={errors.key?.message}
          />
          <TextField
            id="menu-label"
            label="Label *"
            registration={form.register('label')}
            error={errors.label?.message}
          />
          <TextField
            id="menu-path"
            label="Path *"
            hint="The insights-ui address, e.g. /reports"
            registration={form.register('path')}
            error={errors.path?.message}
          />
          <TypeField registration={form.register('type')} />
          <ParentField
            type={current.type}
            parents={navParents(tree, menu)}
            registration={form.register('parentId')}
            error={errors.parentId?.message}
          />
          <TextField
            id="menu-icon"
            label="Icon"
            hint="A Heroicon name, e.g. DocumentIcon. Optional."
            registration={form.register('icon')}
            error={errors.icon?.message}
          />
          <OrderField
            registration={orderField}
            onChange={typeOrder}
            error={errors.sortOrder?.message}
          />
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" {...form.register('isActive')} />
            Active
          </label>
        </fieldset>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={saving} className={SECONDARY_BUTTON}>
            Cancel
          </button>
          <button type="submit" disabled={!changed || saving} className={PRIMARY_BUTTON}>
            {saveLabel(saving)}
          </button>
        </div>
      </form>
      <UnsavedChangesGuard when={changed} tabName="the menu form" />
    </section>
  );
}

function startValues(menu: MenuItem | null, tree: MenuItem[]): MenuFormValues {
  if (menu === null) {
    return newMenuValues(tree);
  }
  return formValuesOf(menu);
}

function formTitle(menu: MenuItem | null): string {
  if (menu === null) {
    return 'Add menu';
  }
  return `Edit ${menu.label}`;
}

function saveLabel(saving: boolean): string {
  if (saving) {
    return 'Saving…';
  }
  return 'Save menu';
}

// Lower-cases the box's text and keeps the cursor where it was
function toLowercase(input: HTMLInputElement) {
  const start = input.selectionStart;
  const end = input.selectionEnd;
  input.value = input.value.toLowerCase();
  input.setSelectionRange(start, end);
}

interface FieldProps {
  registration: UseFormRegisterReturn;
  error?: string;
}

// A box whose typing passes through the form's own handler first
interface TypedFieldProps extends FieldProps {
  onChange: (event: ChangeEvent<HTMLInputElement>) => void;
}

// The key can't change after the menu is created, so an edit only shows it
function KeyField({
  menu,
  registration,
  onChange,
  error,
}: TypedFieldProps & { menu: MenuItem | null }) {
  if (menu !== null) {
    return (
      <div>
        <p className={LABEL}>Key</p>
        <p className="mt-1 text-sm text-gray-900">
          <span className="font-mono">{menu.key}</span>{' '}
          <span className="text-xs text-gray-500">(can't be changed)</span>
        </p>
      </div>
    );
  }
  return (
    <div>
      <label htmlFor="menu-key" className={LABEL}>
        Key *
      </label>
      <input
        id="menu-key"
        {...registration}
        onChange={onChange}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby="menu-key-hint menu-key-error"
        className={INPUT}
      />
      <p id="menu-key-hint" className="mt-1 text-xs text-gray-500">
        Lowercase letters, digits and -, starting with a letter. Can never be changed.
      </p>
      <FieldError id="menu-key-error" message={error} />
    </div>
  );
}

function TypeField({ registration }: { registration: UseFormRegisterReturn }) {
  return (
    <fieldset>
      <legend className={LABEL}>Type *</legend>
      <div className="mt-1 flex gap-4 text-sm text-gray-700">
        <label className="flex items-center gap-1">
          <input type="radio" value="NAV" {...registration} />
          NAV
        </label>
        <label className="flex items-center gap-1">
          <input type="radio" value="DETAIL" {...registration} />
          DETAIL
        </label>
      </div>
      <p className="mt-1 text-xs text-gray-500">
        NAV: an item in the sidebar. DETAIL: a page opened from a NAV&apos;s screen.
      </p>
    </fieldset>
  );
}

interface ParentFieldProps extends FieldProps {
  type: string;
  parents: MenuItem[];
}

// Only a DETAIL has a parent. For a NAV the box is not drawn; a pick made before stays in the form
// but is never sent
function ParentField({ type, parents, registration, error }: ParentFieldProps) {
  if (type !== 'DETAIL') {
    return null;
  }
  return (
    <div>
      <label htmlFor="menu-parent" className={LABEL}>
        Parent *
      </label>
      <select
        id="menu-parent"
        {...registration}
        aria-invalid={error !== undefined}
        aria-describedby="menu-parent-error"
        className={INPUT}
      >
        <option value="">Pick a NAV menu</option>
        {parents.map((parent) => (
          <option key={parent.id} value={parent.id}>
            {parentLabel(parent)}
          </option>
        ))}
      </select>
      <FieldError id="menu-parent-error" message={error} />
    </div>
  );
}

function parentLabel(parent: MenuItem): string {
  if (parent.isActive) {
    return parent.label;
  }
  return `${parent.label} (inactive)`;
}

function OrderField({ registration, onChange, error }: TypedFieldProps) {
  return (
    <div>
      <label htmlFor="menu-order" className={LABEL}>
        Order *
      </label>
      <input
        id="menu-order"
        type="number"
        step="1"
        {...registration}
        onChange={onChange}
        aria-invalid={error !== undefined}
        aria-describedby="menu-order-hint menu-order-error"
        className={INPUT}
      />
      <p id="menu-order-hint" className="mt-1 text-xs text-gray-500">
        Smaller comes first. Leave it to add at the end.
      </p>
      <FieldError id="menu-order-error" message={error} />
    </div>
  );
}
