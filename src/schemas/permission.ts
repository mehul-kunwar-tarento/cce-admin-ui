import { z } from 'zod';

// The admin service's rules for one permission row, copied exactly and never stricter. The
// service trims the pattern before checking it, so these checks look at the trimmed text too.
export const HTTP_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

function isNotBlank(value: string): boolean {
  return value.trim() !== '';
}

function startsWithSlash(value: string): boolean {
  return value.trim().startsWith('/');
}

function patternFits(value: string): boolean {
  return value.trim().length <= 512;
}

// A category is sent trimmed, so its trimmed length is what the server sees
function categoryFits(value: string): boolean {
  return value.trim().length <= 255;
}

const permissionRow = z.object({
  httpMethod: z.enum(HTTP_METHODS, 'Choose GET, POST, PUT, PATCH or DELETE.'),
  uriPattern: z
    .string()
    .refine(isNotBlank, 'URI pattern is required.')
    .refine(startsWithSlash, 'Must start with /.')
    .refine(patternFits, 'At most 512 characters.'),
  description: z.string(), // no limit
  resourceCategory: z.string().refine(categoryFits, 'At most 255 characters.'),
});

export const permissionsSchema = z.object({
  permissions: z.array(permissionRow).min(1, 'Add at least one row'),
});

export type PermissionsValues = z.infer<typeof permissionsSchema>;
export type PermissionFormRow = PermissionsValues['permissions'][number];
