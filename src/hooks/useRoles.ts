import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRole,
  deleteRole,
  getAllRoles,
  getRole,
  getRoles,
  syncRole,
  updateRole,
} from '../api/roles';
import type { UpdateRoleRequest } from '../api/types';
import { savedSomething } from './savedSomething';

// While the next page loads, the one already shown stays on screen
export function useRoles(page: number) {
  return useQuery({
    queryKey: ['roles', page],
    queryFn: () => getRoles(page),
    placeholderData: keepPreviousData,
  });
}

// Every role; "enabled: false" waits until a screen really needs them
export function useAllRoles(enabled = true) {
  return useQuery({ queryKey: ['roles', 'all'], queryFn: getAllRoles, enabled: enabled });
}

export function useRole(id: string) {
  return useQuery({ queryKey: ['role', id], queryFn: () => getRole(id) });
}

export function useCreateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createRole,
    onSettled: async (_role, error) => {
      if (savedSomething(error)) {
        await queryClient.invalidateQueries({ queryKey: ['roles'] });
      }
    },
  });
}

interface UpdateRoleVariables {
  id: string;
  changes: UpdateRoleRequest;
}

export function useUpdateRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: UpdateRoleVariables) => updateRole(variables.id, variables.changes),
    onSettled: async (_role, error, variables) => {
      if (savedSomething(error)) {
        // Only the role itself, not its menus or permissions, whose keys start the same way
        await queryClient.invalidateQueries({ queryKey: ['role', variables.id], exact: true });
        await queryClient.invalidateQueries({ queryKey: ['roles'] });
      }
    },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteRole,
    onSettled: async (_nothing, error) => {
      if (savedSomething(error)) {
        await queryClient.invalidateQueries({ queryKey: ['roles'] });
      }
    },
  });
}

// Changes nothing in the database, so nothing to refresh
export function useSyncRole() {
  return useMutation({ mutationFn: syncRole });
}
