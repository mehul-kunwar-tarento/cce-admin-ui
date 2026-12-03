import { z } from 'zod';

// The admin service's rules, copied exactly and never stricter; the server stays the judge
const ROLE_NAME_PATTERN = /^[A-Z][A-Z0-9_]*$/;

function isNotBlank(value: string): boolean {
  return value.trim() !== '';
}

const displayName = z
  .string()
  .refine(isNotBlank, 'Display name is required.')
  .max(255, 'At most 255 characters.');

export const createRoleSchema = z.object({
  name: z
    .string()
    .min(1, 'Name is required.')
    .max(100, 'At most 100 characters.')
    .regex(ROLE_NAME_PATTERN, 'Use capital letters, digits and _, starting with a letter.'),
  displayName: displayName,
  description: z.string(),
});

export const updateRoleSchema = z.object({
  displayName: displayName,
  description: z.string(),
});

export type CreateRoleValues = z.infer<typeof createRoleSchema>;
export type UpdateRoleValues = z.infer<typeof updateRoleSchema>;
