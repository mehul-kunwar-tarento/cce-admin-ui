import { z } from 'zod';
import { trimLikeServer } from './serverText';

// The admin service's rules for a menu, copied exactly; the server stays the judge. Rules that
// need other menus (a key in use, a parent that is a DETAIL, a NAV with DETAILs turning into a
// DETAIL) are left to the server. One rule is stricter on purpose: the order must be a whole
// number, because the server would quietly save 1.5 as 1.

const KEY_PATTERN = /^[a-z][a-z0-9-]*$/;
// Java's Integer, the type of the server's sortOrder
const SMALLEST_ORDER = -2147483648;
const LARGEST_ORDER = 2147483647;
const WHOLE_NUMBER = 'Enter a whole number.';

function isNotBlank(value: string): boolean {
  return trimLikeServer(value) !== '';
}

export const menuSchema = z
  .object({
    // Checked as sent: the server does not trim it
    key: z
      .string()
      .min(1, 'Key is required.')
      .max(100, 'At most 100 characters.')
      .regex(KEY_PATTERN, 'Use lowercase letters, digits and -, starting with a letter.'),
    label: z.string().refine(isNotBlank, 'Label is required.').max(255, 'At most 255 characters.'),
    path: z.string().refine(isNotBlank, 'Path is required.').max(512, 'At most 512 characters.'),
    type: z.enum(['NAV', 'DETAIL']),
    parentId: z.string(), // '' = none; sent only for a DETAIL
    icon: z.string().max(100, 'At most 100 characters.'), // optional; '' = none
    // An empty number box gives NaN, which is not a number
    sortOrder: z
      .number({ error: WHOLE_NUMBER })
      .min(SMALLEST_ORDER, `Order must be at least ${SMALLEST_ORDER}.`)
      .max(LARGEST_ORDER, `Order must be at most ${LARGEST_ORDER}.`)
      .int(WHOLE_NUMBER),
    isActive: z.boolean(),
  })
  .superRefine((values, context) => {
    if (values.type === 'DETAIL' && values.parentId === '') {
      context.addIssue({
        code: 'custom',
        path: ['parentId'],
        message: 'Pick the NAV menu this DETAIL sits under.',
      });
    }
  });

export type MenuFormValues = z.infer<typeof menuSchema>;
