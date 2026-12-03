import type { MenuItem, RoleMenuItem } from '../../api/types';

export function idsOf(menus: RoleMenuItem[]): Set<string> {
  const ids = new Set<string>();
  for (const menu of menus) {
    ids.add(menu.id);
  }
  return ids;
}

export function sameIds(a: Set<string>, b: Set<string>): boolean {
  if (a.size !== b.size) {
    return false;
  }
  for (const id of a) {
    if (!b.has(id)) {
      return false;
    }
  }
  return true;
}

// The ticked ids in the tree's order, so the request is the same for the same ticks
export function tickedInTreeOrder(tree: MenuItem[], ticked: Set<string>): string[] {
  const ids: string[] = [];
  for (const nav of tree) {
    if (ticked.has(nav.id)) {
      ids.push(nav.id);
    }
    for (const detail of nav.children) {
      if (ticked.has(detail.id)) {
        ids.push(detail.id);
      }
    }
  }
  return ids;
}

// One sentence for each ticked DETAIL whose NAV is not ticked
export function detailWithoutNavWarnings(tree: MenuItem[], ticked: Set<string>): string[] {
  const warnings: string[] = [];
  for (const nav of tree) {
    if (ticked.has(nav.id)) {
      continue;
    }
    for (const detail of nav.children) {
      if (ticked.has(detail.id)) {
        warnings.push(
          `${detail.label} is ticked without ${nav.label}. Users get it only if another of their roles gives ${nav.label}.`,
        );
      }
    }
  }
  return warnings;
}
