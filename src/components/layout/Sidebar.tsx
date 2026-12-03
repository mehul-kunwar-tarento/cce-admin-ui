import type { ComponentType, SVGProps } from 'react';
import { NavLink } from 'react-router-dom';
import { Bars3Icon, ShieldCheckIcon, UsersIcon } from '@heroicons/react/24/outline';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
}

// The same for every user: what someone may do is decided by the gateway on each call
const NAV_ITEMS: NavItem[] = [
  { to: '/users', label: 'Users', icon: UsersIcon },
  { to: '/roles', label: 'Roles', icon: ShieldCheckIcon },
  { to: '/menus', label: 'Menus', icon: Bars3Icon },
];

const LINK_STYLE =
  'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors';

function linkClass({ isActive }: { isActive: boolean }): string {
  if (isActive) {
    return `${LINK_STYLE} bg-blue-50 text-blue-700`;
  }
  return `${LINK_STYLE} text-gray-600 hover:bg-gray-50 hover:text-gray-900`;
}

function SidebarLink({ item }: { item: NavItem }) {
  const Icon = item.icon;
  return (
    <li>
      <NavLink to={item.to} className={linkClass}>
        <Icon className="h-4.5 w-4.5 flex-shrink-0" />
        {item.label}
      </NavLink>
    </li>
  );
}

export function Sidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 flex w-56 flex-col border-r border-gray-200 bg-white">
      <div className="flex h-14 items-center gap-2 border-b border-gray-100 px-4">
        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600">
          <span className="text-xs font-bold text-white">C</span>
        </div>
        <span className="text-sm font-bold text-gray-900">CCE Admin</span>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        <ul className="space-y-0.5">
          {NAV_ITEMS.map((item) => (
            <SidebarLink key={item.to} item={item} />
          ))}
        </ul>
      </nav>
    </aside>
  );
}
