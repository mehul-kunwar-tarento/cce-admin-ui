import { apiGet, apiPost, apiPut } from './client';
import type { MenuItem, MenuRequest } from './types';

function menuPath(id: string): string {
  return `/menus/${encodeURIComponent(id)}`;
}

// The whole catalog as a tree: each NAV with its DETAIL menus in children, inactive ones included
export function getMenuTree(): Promise<MenuItem[]> {
  return apiGet<MenuItem[]>('/menus');
}

// The answer is the new menu, with no children
export function createMenu(request: MenuRequest): Promise<MenuItem> {
  return apiPost<MenuItem>('/menus', request);
}

// Sends the complete menu: a field left out is saved as empty, not kept. The answer is the menu
// itself with no children; the tree is read again to see it in place
export function updateMenu(id: string, menu: MenuRequest): Promise<MenuItem> {
  return apiPut<MenuItem>(menuPath(id), menu);
}
