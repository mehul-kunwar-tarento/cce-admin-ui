import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getRolePermissions, saveRolePermissions } from '../api/rolePermissions';
import type { PermissionInput } from '../api/types';
import { savedSomething } from './savedSomething';

export function useRolePermissions(roleId: string) {
  return useQuery({
    queryKey: ['role', roleId, 'permissions'],
    queryFn: () => getRolePermissions(roleId),
  });
}

interface SavePermissionsVariables {
  roleId: string;
  permissions: PermissionInput[]; // every row, not only the changes
}

// A 502 means the rows were saved and only the gateway sync failed, so it refreshes too
export function useSavePermissions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: SavePermissionsVariables) =>
      saveRolePermissions(variables.roleId, variables.permissions),
    onSettled: async (_rows, error, variables) => {
      if (savedSomething(error)) {
        await queryClient.invalidateQueries({
          queryKey: ['role', variables.roleId, 'permissions'],
        });
      }
    },
  });
}
