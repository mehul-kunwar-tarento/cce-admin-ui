import type { UseFormRegisterReturn } from 'react-hook-form';
import { FieldError } from './FieldError';
import { INPUT, LABEL } from './formStyles';

interface TextFieldProps {
  id: string;
  label: string;
  hint?: string;
  registration: UseFormRegisterReturn;
  error?: string;
}

// A label, the box, an optional hint and the message under it
export function TextField({ id, label, hint, registration, error }: TextFieldProps) {
  return (
    <div>
      <label htmlFor={id} className={LABEL}>
        {label}
      </label>
      <input
        id={id}
        {...registration}
        autoComplete="off"
        aria-invalid={error !== undefined}
        aria-describedby={`${id}-hint ${id}-error`}
        className={INPUT}
      />
      <Hint id={`${id}-hint`} text={hint} />
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function Hint({ id, text }: { id: string; text?: string }) {
  if (text === undefined) {
    return null;
  }
  return (
    <p id={id} className="mt-1 text-xs text-gray-500">
      {text}
    </p>
  );
}
