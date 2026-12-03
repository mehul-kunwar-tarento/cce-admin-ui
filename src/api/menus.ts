import { apiGet } from './client';
import type { MenuItem } from './types';

// The whole catalog as a tree: each NAV with its DETAIL menus in children, inactive ones included
export function getMenuTree(): Promise<MenuItem[]> {
  return apiGet<MenuItem[]>('/menus');
}
