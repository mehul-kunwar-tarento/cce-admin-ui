import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import {
  changeUserRoles,
  changeUserStatus,
  createUser,
  getUser,
  getUsers,
  resetPassword,
  updateUser,
} from '../api/users';
import type { UpdateUserRequest, UserFilters, UserStatus } from '../api/types';

// A users save that fails, even with a 502, leaves the user record as it was, so only a
// success refreshes anything

// While the next page loads, the one already shown stays on screen
export function useUsers(filters: UserFilters) {
  return useQuery({
    queryKey: ['users', filters],
    queryFn: () => getUsers(filters),
    placeholderData: keepPreviousData,
  });
}

export function useUser(id: string) {
  return useQuery({ queryKey: ['user', id], queryFn: () => getUser(id) });
}

// The user and every list page that may show them
async function refreshUser(queryClient: QueryClient, id: string) {
  await queryClient.invalidateQueries({ queryKey: ['user', id] });
  await queryClient.invalidateQueries({ queryKey: ['users'] });
}

export function useCreateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createUser,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

interface UpdateUserVariables {
  id: string;
  profile: UpdateUserRequest;
}

export function useUpdateUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: UpdateUserVariables) => updateUser(variables.id, variables.profile),
    onSuccess: async (_user, variables) => {
      await refreshUser(queryClient, variables.id);
    },
  });
}

interface ChangeStatusVariables {
  id: string;
  status: UserStatus;
}

export function useChangeUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: ChangeStatusVariables) =>
      changeUserStatus(variables.id, variables.status),
    onSuccess: async (_user, variables) => {
      await refreshUser(queryClient, variables.id);
    },
  });
}

interface ChangeRolesVariables {
  id: string;
  roleIds: string[]; // every role the user should have, not only the changes
}

export function useChangeUserRoles() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (variables: ChangeRolesVariables) =>
      changeUserRoles(variables.id, variables.roleIds),
    onSuccess: async (_user, variables) => {
      await refreshUser(queryClient, variables.id);
    },
  });
}

// Changes no user field, so nothing to refresh
export function useResetPassword() {
  return useMutation({ mutationFn: resetPassword });
}
