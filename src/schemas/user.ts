import { z } from 'zod';
import { trimLikeServer } from './serverText';

// The admin service's rules for users, copied exactly and never stricter; the server stays the
// judge. "Blank" and "trimmed" mean the server's trim (spaces, tabs, line breaks only).

function isNotBlank(value: string): boolean {
  return trimLikeServer(value) !== '';
}

// The server trims and lowercases username and email before checking them
function cleanedLikeServer(value: string): string {
  return trimLikeServer(value).toLowerCase();
}

function hasLengthBetween(min: number, max: number) {
  return (value: string) => {
    const length = cleanedLikeServer(value).length;
    return length >= min && length <= max;
  };
}

// Only what every valid address has: some text before the last @ and some after it. The server
// accepts addresses such as a@b or é@x.org, so a stricter check here would refuse good ones.
function looksLikeEmail(value: string): boolean {
  const cleaned = cleanedLikeServer(value);
  const at = cleaned.lastIndexOf('@');
  return at > 0 && at < cleaned.length - 1;
}

const username = z
  .string()
  .refine(isNotBlank, 'Username is required.')
  .refine(hasLengthBetween(3, 255), "Use 3–255 characters (spaces at the ends don't count).");

const email = z
  .string()
  .refine(isNotBlank, 'Email is required.')
  .refine(looksLikeEmail, 'Enter a valid email address.')
  .refine(hasLengthBetween(0, 255), 'At most 255 characters.');

// Names are checked as typed: not blank, at most 255 characters
function nameRule(label: string) {
  return z.string().refine(isNotBlank, `${label} is required.`).max(255, 'At most 255 characters.');
}

export const createUserSchema = z.object({
  username: username,
  email: email,
  firstName: nameRule('First name'),
  lastName: nameRule('Last name'),
  facilityScope: z.string(), // optional, no rule
  roleIds: z.array(z.string()).min(1, 'Pick at least one role.'),
});

export const updateProfileSchema = z.object({
  firstName: nameRule('First name'),
  lastName: nameRule('Last name'),
  email: email,
  facilityScope: z.string(),
});

export const userRolesSchema = z.object({
  roleIds: z.array(z.string()).min(1, 'Pick at least one role.'),
});

export type CreateUserValues = z.infer<typeof createUserSchema>;
export type UpdateProfileValues = z.infer<typeof updateProfileSchema>;
export type UserRolesValues = z.infer<typeof userRolesSchema>;
