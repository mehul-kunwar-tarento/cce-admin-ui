import type { Permission, PermissionInput } from '../../api/types';
import type { PermissionFormRow } from '../../schemas/permission';

// A new row starts as GET with empty boxes
export const EMPTY_ROW: PermissionFormRow = {
  httpMethod: 'GET',
  uriPattern: '',
  description: '',
  resourceCategory: '',
};

// A saved row as the form holds it: a text box can't hold null, so none becomes ''. The
// server's id is left out: it changes on every save, and the form keys each row itself.
export function toFormRow(permission: Permission): PermissionFormRow {
  return {
    httpMethod: permission.httpMethod,
    uriPattern: permission.uriPattern,
    description: textOf(permission.description),
    resourceCategory: textOf(permission.resourceCategory),
  };
}

export function toFormRows(permissions: Permission[]): PermissionFormRow[] {
  const rows: PermissionFormRow[] = [];
  for (const permission of permissions) {
    rows.push(toFormRow(permission));
  }
  return rows;
}

function textOf(value: string | null): string {
  if (value === null) {
    return '';
  }
  return value;
}

// A row as it is sent and compared: ends trimmed, a blank note as none
export function cleanRow(row: PermissionFormRow): PermissionInput {
  return {
    httpMethod: row.httpMethod,
    uriPattern: row.uriPattern.trim(),
    description: noneIfBlank(row.description),
    resourceCategory: noneIfBlank(row.resourceCategory),
  };
}

export function cleanRows(rows: PermissionFormRow[]): PermissionInput[] {
  const cleaned: PermissionInput[] = [];
  for (const row of rows) {
    cleaned.push(cleanRow(row));
  }
  return cleaned;
}

function noneIfBlank(text: string): string | null {
  const trimmed = text.trim();
  if (trimmed === '') {
    return null;
  }
  return trimmed;
}

// Method and pattern: the server keeps only the first row for each
function doorOf(row: PermissionInput): string {
  return `${row.httpMethod} ${row.uriPattern}`;
}

function withoutRepeats(rows: PermissionInput[]): PermissionInput[] {
  const seen = new Set<string>();
  const kept: PermissionInput[] = [];
  for (const row of rows) {
    if (!seen.has(doorOf(row))) {
      seen.add(doorOf(row));
      kept.push(row);
    }
  }
  return kept;
}

// One text per row holding all four values; JSON keeps "a b" + "c" apart from "a" + "b c"
function keysOf(rows: PermissionInput[]): Set<string> {
  const keys = new Set<string>();
  for (const row of rows) {
    keys.add(
      JSON.stringify([row.httpMethod, row.uriPattern, row.description, row.resourceCategory]),
    );
  }
  return keys;
}

// Do two lists save the same thing? Compared as the server compares: a repeated method +
// pattern counts once (the first one wins), and order doesn't matter.
export function sameRows(a: PermissionInput[], b: PermissionInput[]): boolean {
  const aKeys = keysOf(withoutRepeats(a));
  const bKeys = keysOf(withoutRepeats(b));
  if (aKeys.size !== bKeys.size) {
    return false;
  }
  for (const key of aKeys) {
    if (!bKeys.has(key)) {
      return false;
    }
  }
  return true;
}

// For each row, the number (from 1) of an earlier row with the same method and pattern, or
// null. A row with an empty pattern is left alone: it gets its own field message.
export function duplicateOf(rows: PermissionFormRow[]): (number | null)[] {
  const firstRowOf = new Map<string, number>();
  const marks: (number | null)[] = [];
  for (let index = 0; index < rows.length; index++) {
    const row = cleanRow(rows[index]);
    const first = firstRowOf.get(doorOf(row));
    if (row.uriPattern === '') {
      marks.push(null);
    } else if (first === undefined) {
      firstRowOf.set(doorOf(row), index + 1);
      marks.push(null);
    } else {
      marks.push(first);
    }
  }
  return marks;
}
