import { ApiError } from '../../api/client';
import { ErrorNotice } from './ErrorNotice';
import { ForbiddenNotice } from './ForbiddenNotice';

interface FormErrorProps {
  error: Error | null;
  forbiddenAction: string; // finishes "You don't have permission to …"
}

// A save's failure that belongs to no single field, shown at the top of the form
export function FormError({ error, forbiddenAction }: FormErrorProps) {
  if (error === null) {
    return null;
  }
  if (error instanceof ApiError && error.code === 'FORBIDDEN') {
    return <ForbiddenNotice action={forbiddenAction} serverMessage={error.message} />;
  }
  return <ErrorNotice message={error.message} />;
}
