interface FieldErrorProps {
  id: string; // the field's aria-describedby points here
  message?: string;
}

// The red message under a field, from the browser's check or from the server
export function FieldError({ id, message }: FieldErrorProps) {
  if (message === undefined) {
    return null;
  }
  return (
    <p id={id} className="mt-1 text-xs text-red-700">
      {message}
    </p>
  );
}
