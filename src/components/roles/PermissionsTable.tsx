import { useState } from 'react';
import type { ReactNode } from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import type { UseFormRegister } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Permission, PermissionInput, Role } from '../../api/types';
import { HTTP_METHODS, permissionsSchema } from '../../schemas/permission';
import type { PermissionFormRow, PermissionsValues } from '../../schemas/permission';
import { FieldError } from '../shared/FieldError';
import { CELL_INPUT, PRIMARY_BUTTON, SECONDARY_BUTTON } from '../shared/formStyles';
import { UnsavedChangesGuard } from '../shared/UnsavedChangesGuard';
import { cleanRows, duplicateOf, EMPTY_ROW, sameRows, toFormRows } from './permissionRows';

const ME_MENUS_HINT =
  'Every role must keep a GET row that opens /admin/v1/me/menus, e.g. GET /admin/v1/me/** (new roles get this automatically).';
const PATTERN_HINT =
  '* matches one part of a path, ** any number of parts (e.g. /admin/v1/users/** covers /admin/v1/users/123/roles)';

interface PermissionsTableProps {
  role: Role;
  loaded: Permission[]; // the role's rows as read when the table was drawn
  saving: boolean;
  syncing: boolean;
  onSave: (permissions: PermissionInput[]) => void;
  onEdit: () => void;
  syncButton: (changed: boolean) => ReactNode; // drawn next to Save; it needs to know about edits
}

export function PermissionsTable({
  role,
  loaded,
  saving,
  syncing,
  onSave,
  onEdit,
  syncButton,
}: PermissionsTableProps) {
  const editable = !role.isSystem;
  const form = useForm<PermissionsValues>({
    resolver: zodResolver(permissionsSchema),
    defaultValues: { permissions: toFormRows(loaded) },
  });
  const rows = useFieldArray({ control: form.control, name: 'permissions' });
  // The rows as they are now; the table is drawn again on every change
  const current = useWatch({ control: form.control, name: 'permissions' });
  // What the table started from, kept as it was: the form keeps its starting values the same way
  const [start] = useState(() => cleanRows(toFormRows(loaded)));
  const changed = !sameRows(cleanRows(current), start);
  const duplicates = duplicateOf(current);
  const errors = form.formState.errors;
  const empty = rows.fields.length === 0;

  function submit(values: PermissionsValues) {
    onSave(cleanRows(values.permissions));
  }

  function addRow() {
    onEdit();
    rows.append(EMPTY_ROW);
  }

  function removeRow(index: number) {
    onEdit();
    rows.remove(index);
  }

  return (
    <div className="rounded-md border border-gray-200 bg-white p-4">
      <h2 className="text-base font-semibold text-gray-900">Permissions for {role.name}</h2>
      <p className="text-xs text-gray-500">
        Which APIs this role's users may call; the gateway enforces it.
      </p>
      <p className="mt-2 text-sm text-gray-700">{ME_MENUS_HINT}</p>
      {/* Typing in any box or picking a method bubbles up here */}
      <form onSubmit={form.handleSubmit(submit)} onChange={onEdit} noValidate className="mt-3">
        {/* One switch locks every box and button inside: while saving, and for a system role */}
        <fieldset disabled={saving || !editable} className="min-w-0">
          {/* Shares of the table's width, so Description gets the room that is left */}
          <table className="w-full table-fixed text-sm">
            <thead>
              <tr className="text-left text-xs font-medium text-gray-500">
                <th className="w-24 py-1 pr-2">Method</th>
                <th className="w-1/3 py-1 pr-2">URI pattern</th>
                <th className="py-1 pr-2">Description</th>
                <th className="w-1/6 py-1 pr-2">Category</th>
                <th className="w-8 py-1">
                  <span className="sr-only">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.fields.map((field, index) => (
                <PermissionRowLine
                  key={field.id}
                  index={index}
                  register={form.register}
                  patternError={errors.permissions?.[index]?.uriPattern?.message}
                  categoryError={errors.permissions?.[index]?.resourceCategory?.message}
                  duplicateOf={duplicates[index]}
                  values={current[index]}
                  editable={editable}
                  onRemove={removeRow}
                />
              ))}
            </tbody>
          </table>
          <AddRowButton editable={editable} onClick={addRow} />
        </fieldset>
        <p className="mt-2 text-xs text-gray-500">{PATTERN_HINT}</p>
        <div className="mt-4 flex items-center justify-end gap-3">
          <EmptyNote empty={empty} />
          {syncButton(changed)}
          <SaveButton
            editable={editable}
            empty={empty}
            changed={changed}
            saving={saving}
            syncing={syncing}
          />
        </div>
      </form>
      <UnsavedChangesGuard when={changed} tabName="Permissions" />
    </div>
  );
}

interface PermissionRowLineProps {
  index: number;
  register: UseFormRegister<PermissionsValues>;
  patternError?: string;
  categoryError?: string;
  duplicateOf: number | null | undefined; // undefined for a moment while a row is added
  values: PermissionFormRow | undefined; // what the row's boxes hold now
  editable: boolean;
  onRemove: (index: number) => void;
}

function PermissionRowLine({
  index,
  register,
  patternError,
  categoryError,
  duplicateOf,
  values,
  editable,
  onRemove,
}: PermissionRowLineProps) {
  const number = index + 1;
  const patternNotes = `permission-${index}-pattern-error permission-${index}-duplicate`;
  return (
    <tr className={rowClass(duplicateOf)}>
      <td className="py-1 pr-2 align-top">
        <select
          {...register(`permissions.${index}.httpMethod`)}
          aria-label={`Method, row ${number}`}
          className={CELL_INPUT}
        >
          {HTTP_METHODS.map((method) => (
            <option key={method} value={method}>
              {method}
            </option>
          ))}
        </select>
      </td>
      <td className="py-1 pr-2 align-top">
        <input
          {...register(`permissions.${index}.uriPattern`)}
          aria-label={`URI pattern, row ${number}`}
          aria-invalid={patternError !== undefined}
          aria-describedby={patternNotes}
          title={fullText(values, 'uriPattern')}
          autoComplete="off"
          className={`font-mono ${CELL_INPUT}`}
        />
        <FieldError id={`permission-${index}-pattern-error`} message={patternError} />
        <DuplicateMark id={`permission-${index}-duplicate`} duplicateOf={duplicateOf} />
      </td>
      <td className="py-1 pr-2 align-top">
        <input
          {...register(`permissions.${index}.description`)}
          aria-label={`Description, row ${number}`}
          title={fullText(values, 'description')}
          autoComplete="off"
          className={CELL_INPUT}
        />
      </td>
      <td className="py-1 pr-2 align-top">
        <input
          {...register(`permissions.${index}.resourceCategory`)}
          aria-label={`Category, row ${number}`}
          aria-invalid={categoryError !== undefined}
          aria-describedby={`permission-${index}-category-error`}
          title={fullText(values, 'resourceCategory')}
          autoComplete="off"
          className={CELL_INPUT}
        />
        <FieldError id={`permission-${index}-category-error`} message={categoryError} />
      </td>
      <td className="py-1 align-top">
        <RemoveButton editable={editable} number={number} onClick={() => onRemove(index)} />
      </td>
    </tr>
  );
}

type TextColumn = 'uriPattern' | 'description' | 'resourceCategory';

// The box's whole text as its tooltip: a long value is cut off on screen, and a locked box
// can't be clicked into to read the rest
function fullText(values: PermissionFormRow | undefined, column: TextColumn): string | undefined {
  if (values === undefined || values[column] === '') {
    return undefined;
  }
  return values[column];
}

function rowClass(duplicateOf: number | null | undefined): string {
  if (typeof duplicateOf === 'number') {
    return 'bg-amber-50';
  }
  return '';
}

function DuplicateMark({ id, duplicateOf }: { id: string; duplicateOf: number | null | undefined }) {
  if (typeof duplicateOf !== 'number') {
    return null;
  }
  return (
    <p id={id} className="mt-1 text-xs text-amber-800">
      Duplicate of row {duplicateOf}: only the first is saved.
    </p>
  );
}

interface RemoveButtonProps {
  editable: boolean;
  number: number;
  onClick: () => void;
}

// A system role's rows can't be changed: no ✕, no Add, no Save
function RemoveButton({ editable, number, onClick }: RemoveButtonProps) {
  if (!editable) {
    return null;
  }
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Remove row ${number}`}
      className="px-1 py-1 text-gray-500 hover:text-red-700"
    >
      ✕
    </button>
  );
}

function AddRowButton({ editable, onClick }: { editable: boolean; onClick: () => void }) {
  if (!editable) {
    return null;
  }
  return (
    <button type="button" onClick={onClick} className={`mt-2 ${SECONDARY_BUTTON}`}>
      + Add row
    </button>
  );
}

interface SaveButtonProps {
  editable: boolean;
  empty: boolean;
  changed: boolean;
  saving: boolean;
  syncing: boolean;
}

// Save is off while the rows save the same thing as now, when there are none, and while the
// server is still answering a Save or a Re-sync
function SaveButton({ editable, empty, changed, saving, syncing }: SaveButtonProps) {
  if (!editable) {
    return null;
  }
  let label = 'Save permissions';
  if (saving) {
    label = 'Saving…';
  }
  return (
    <button
      type="submit"
      disabled={empty || !changed || saving || syncing}
      className={PRIMARY_BUTTON}
    >
      {label}
    </button>
  );
}

function EmptyNote({ empty }: { empty: boolean }) {
  if (!empty) {
    return null;
  }
  return <p className="text-xs text-gray-600">Add at least one row</p>;
}
