import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getRoleMenus, saveRoleMenus } from '../api/roleMenus';
import { savedSomething } from './savedSomething';

export function useRoleMenus(roleId: string) {
  return useQuery({ queryKey: ['role', roleId, 'menus'], queryFn: () => getRoleMenus(roleId) });
}

interface SaveRoleMenusVariables {
  roleId: string;
  menuIds: string[]; // every ticked menu, not only the changes
}

export function useSaveRoleMenus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: SaveRoleMenusVariables) =>
      saveRoleMenus(variables.roleId, variables.menuIds),
    onSettled: async (_result, error, variables) => {
      if (savedSomething(error)) {
        await queryClient.invalidateQueries({ queryKey: ['role', variables.roleId, 'menus'] });
      }
    },
  });
}
