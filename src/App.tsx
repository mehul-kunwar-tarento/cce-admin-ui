import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/layout/Layout';
import { RoleMenusTab } from './components/roles/RoleMenusTab';
import { RolePermissionsTab } from './components/roles/RolePermissionsTab';
import { MenusPage } from './pages/MenusPage';
import { NewUserPage } from './pages/NewUserPage';
import { RoleDetailPage } from './pages/RoleDetailPage';
import { RolesPage } from './pages/RolesPage';
import { UserPage } from './pages/UserPage';
import { UsersPage } from './pages/UsersPage';

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/users" replace />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="users/new" element={<NewUserPage />} />
        <Route path="users/:id" element={<UserPage />} />
        <Route path="roles" element={<RolesPage />} />
        <Route path="roles/:id" element={<RoleDetailPage />}>
          <Route index element={<RoleMenusTab />} />
          <Route path="permissions" element={<RolePermissionsTab />} />
        </Route>
        <Route path="menus" element={<MenusPage />} />
        <Route path="*" element={<Navigate to="/users" replace />} />
      </Route>
    </Routes>
  );
}
