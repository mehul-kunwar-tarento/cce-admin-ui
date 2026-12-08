import { setupServer } from 'msw/node';
import { meHandlers } from './handlers/me';
import { menusHandlers } from './handlers/menus';
import { roleMenusHandlers } from './handlers/roleMenus';
import { rolePermissionsHandlers } from './handlers/rolePermissions';
import { rolesHandlers } from './handlers/roles';
import { usersHandlers } from './handlers/users';

// The fake API for tests. It answers the reads (/me, roles, a role's menus and permissions, the
// menu tree, users) for every test; a test adds or replaces answers with server.use(...), and
// they are reset after each test. Writes are never answered by default, so nothing saves unless a
// test sets it up.
export const server = setupServer(
  ...meHandlers,
  ...rolesHandlers,
  ...roleMenusHandlers,
  ...rolePermissionsHandlers,
  ...menusHandlers,
  ...usersHandlers,
);
