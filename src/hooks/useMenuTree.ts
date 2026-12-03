import { useQuery } from '@tanstack/react-query';
import { getMenuTree } from '../api/menus';

export function useMenuTree() {
  return useQuery({ queryKey: ['menus'], queryFn: getMenuTree });
}
