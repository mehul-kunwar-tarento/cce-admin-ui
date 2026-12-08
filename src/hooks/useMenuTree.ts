import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createMenu, getMenuTree, updateMenu } from '../api/menus';
import type { MenuRequest } from '../api/types';

// A menu save that fails has changed nothing, so only a success refreshes the tree. A role's
// menus keep their ids when a menu is edited, and its Menus tab takes labels from the tree, so
// they are not refreshed

export function useMenuTree() {
  return useQuery({ queryKey: ['menus'], queryFn: getMenuTree });
}

export function useCreateMenu() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createMenu,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['menus'] });
    },
  });
}

interface UpdateMenuVariables {
  id: string;
  menu: MenuRequest; // the complete menu, not only the changes
}

export function useUpdateMenu() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: UpdateMenuVariables) => updateMenu(variables.id, variables.menu),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['menus'] });
    },
  });
}
