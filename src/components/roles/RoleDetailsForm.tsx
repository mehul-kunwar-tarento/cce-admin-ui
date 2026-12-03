import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { Role, UpdateRoleRequest } from '../../api/types';
import { useUpdateRole } from '../../hooks/useRoles';
import { updateRoleSchema } from '../../schemas/role';
import type { UpdateRoleValues } from '../../schemas/role';
import { FieldError } from '../shared/FieldError';
import { FormError } from '../shared/FormError';
import { INPUT, LABEL, PRIMARY_BUTTON } from '../shared/formStyles';

export function RoleDetailsForm({ role }: { role: Role }) {
  const updateRole = useUpdateRole();
  const form = useForm<UpdateRoleValues>({
    resolver: zodResolver(updateRoleSchema),
    defaultValues: formValuesOf(role),
  });
  const errors = form.formState.errors;
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<Error | null>(null);

  async function save(values: UpdateRoleValues) {
    setSaved(false);
    setFormError(null);
    try {
      const updated = await updateRole.mutateAsync({
        id: role.id,
        changes: toUpdateRequest(values),
      });
      // What the server saved is the new starting point, so Save turns off again
      form.reset(formValuesOf(updated));
      setSaved(true);
    } catch (error) {
      setFormError(error as Error);
    }
  }

  return (
    <div className="rounded-md border border-gray-200 bg-white p-4">
      <h2 className="text-base font-semibold text-gray-900">Details</h2>
      <form onSubmit={form.handleSubmit(save)} noValidate className="mt-3 space-y-3">
        <div>
          <label htmlFor="role-display-name" className={LABEL}>
            Display name
          </label>
          <input
            id="role-display-name"
            {...form.register('displayName')}
            readOnly={role.isSystem}
            autoComplete="off"
            aria-invalid={errors.displayName !== undefined}
            aria-describedby="role-display-name-error"
            className={INPUT}
          />
          <FieldError id="role-display-name-error" message={errors.displayName?.message} />
        </div>
        <div>
          <label htmlFor="role-description" className={LABEL}>
            Description
          </label>
          <input
            id="role-description"
            {...form.register('description')}
            readOnly={role.isSystem}
            autoComplete="off"
            className={INPUT}
          />
        </div>
        <FormError error={formError} forbiddenAction="change roles" />
        <SaveButton
          isSystem={role.isSystem}
          dirty={form.formState.isDirty}
          pending={updateRole.isPending}
        />
      </form>
      <SavedMessage show={saved && !form.formState.isDirty} />
    </div>
  );
}

function formValuesOf(role: Role): UpdateRoleValues {
  let description = '';
  if (role.description !== null) {
    description = role.description;
  }
  return { displayName: role.displayName, description: description };
}

// Both fields are always sent; an empty description clears it
function toUpdateRequest(values: UpdateRoleValues): UpdateRoleRequest {
  let description: string | null = values.description;
  if (values.description.trim() === '') {
    description = null;
  }
  return { displayName: values.displayName, description: description };
}

interface SaveButtonProps {
  isSystem: boolean;
  dirty: boolean;
  pending: boolean;
}

// A system role can't be changed, so it gets no Save button
function SaveButton({ isSystem, dirty, pending }: SaveButtonProps) {
  if (isSystem) {
    return null;
  }
  let label = 'Save details';
  if (pending) {
    label = 'Saving…';
  }
  return (
    <button type="submit" disabled={!dirty || pending} className={PRIMARY_BUTTON}>
      {label}
    </button>
  );
}

function SavedMessage({ show }: { show: boolean }) {
  if (!show) {
    return null;
  }
  return (
    <p role="status" className="mt-3 text-sm font-medium text-green-700">
      Saved.
    </p>
  );
}
