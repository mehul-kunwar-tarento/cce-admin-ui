import type { MenuItem, MenuRequest, MenuType } from '../../api/types';
import type { MenuFormValues } from '../../schemas/menu';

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

// The NAV menus a DETAIL can sit under; never the menu being edited (it can't be its own parent)
export function navParents(tree: MenuItem[], editing: MenuItem | null): MenuItem[] {
  const parents: MenuItem[] = [];
  for (const menu of tree) {
    if (menu.type !== 'NAV') {
      continue;
    }
    if (editing !== null && menu.id === editing.id) {
      continue;
    }
    parents.push(menu);
  }
  return parents;
}

// Where a new menu goes unless the admin says otherwise: a NAV at the end, a DETAIL after its
// parent's last DETAIL (or right after the parent when it has none)
export function suggestedOrder(tree: MenuItem[], type: MenuType, parentId: string): number {
  if (type === 'DETAIL') {
    const parent = findInTree(tree, parentId);
    if (parent !== undefined) {
      return lastOrderUnder(parent) + 1;
    }
  }
  return lastNavOrder(tree) + 10;
}

function lastNavOrder(tree: MenuItem[]): number {
  let last = 0;
  for (const menu of tree) {
    if (menu.type === 'NAV' && menu.sortOrder > last) {
      last = menu.sortOrder;
    }
  }
  return last;
}

function lastOrderUnder(parent: MenuItem): number {
  let last = parent.sortOrder;
  for (const detail of parent.children) {
    if (detail.sortOrder > last) {
      last = detail.sortOrder;
    }
  }
  return last;
}

// The form's start for a new menu: an active NAV at the end of the sidebar
export function newMenuValues(tree: MenuItem[]): MenuFormValues {
  return {
    key: '',
    label: '',
    path: '',
    type: 'NAV',
    parentId: '',
    icon: '',
    sortOrder: suggestedOrder(tree, 'NAV', ''),
    isActive: true,
  };
}

// The form's start for an edit; the boxes hold text, so "none" is ''
export function formValuesOf(menu: MenuItem): MenuFormValues {
  let parentId = '';
  if (menu.parentId !== null) {
    parentId = menu.parentId;
  }
  let icon = '';
  if (menu.icon !== null) {
    icon = menu.icon;
  }
  return {
    key: menu.key,
    label: menu.label,
    path: menu.path,
    type: menu.type,
    parentId: parentId,
    icon: icon,
    sortOrder: menu.sortOrder,
    isActive: menu.isActive,
  };
}

// The complete request: a NAV never sends a parent (a pick left in the hidden box is ignored),
// an empty icon is none
export function requestFromForm(values: MenuFormValues): MenuRequest {
  let parentId: string | null = null;
  if (values.type === 'DETAIL') {
    parentId = values.parentId;
  }
  let icon: string | null = values.icon;
  if (icon === '') {
    icon = null;
  }
  return {
    key: values.key,
    label: values.label,
    path: values.path,
    type: values.type,
    parentId: parentId,
    icon: icon,
    sortOrder: values.sortOrder,
    isActive: values.isActive,
  };
}

// Would this save change anything? Field by field
export function sameRequest(a: MenuRequest, b: MenuRequest): boolean {
  return (
    a.key === b.key &&
    a.label === b.label &&
    a.path === b.path &&
    a.type === b.type &&
    a.parentId === b.parentId &&
    a.icon === b.icon &&
    a.sortOrder === b.sortOrder &&
    a.isActive === b.isActive
  );
}
