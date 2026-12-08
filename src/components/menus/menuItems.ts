import type { MenuItem, MenuRequest } from '../../api/types';

// The complete request that saves this menu as it is; a change is made on this copy
export function requestOf(menu: MenuItem): MenuRequest {
  return {
    key: menu.key,
    label: menu.label,
    path: menu.path,
    type: menu.type,
    parentId: menu.parentId,
    icon: menu.icon,
    sortOrder: menu.sortOrder,
    isActive: menu.isActive,
  };
}

// The menu with this id, NAV or DETAIL, or undefined when the tree no longer has it
export function findInTree(tree: MenuItem[], id: string): MenuItem | undefined {
  for (const nav of tree) {
    if (nav.id === id) {
      return nav;
    }
    for (const detail of nav.children) {
      if (detail.id === id) {
        return detail;
      }
    }
  }
  return undefined;
}
