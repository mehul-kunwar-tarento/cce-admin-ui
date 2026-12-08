import { Fragment } from 'react';
import type { ReactNode } from 'react';
import type { MenuItem } from '../../api/types';

interface MenuTreeProps {
  tree: MenuItem[];
  actions: (menu: MenuItem) => ReactNode; // the row's buttons, drawn after the seven columns
}

// The catalog as a table: each NAV row followed by its DETAIL rows, indented, in the server's order
export function MenuTree({ tree, actions }: MenuTreeProps) {
  return (
    <div className="overflow-x-auto rounded-md border border-gray-200 bg-white">
      <table className="min-w-full text-sm">
        <thead className="bg-gray-50 text-left text-xs font-medium uppercase text-gray-500">
          <tr>
            <th className="px-4 py-2">Label</th>
            <th className="px-4 py-2">Key</th>
            <th className="px-4 py-2">Path</th>
            <th className="px-4 py-2">Icon</th>
            <th className="px-4 py-2">Type</th>
            <th className="px-4 py-2">Order</th>
            <th className="px-4 py-2">Active</th>
            <th className="px-4 py-2">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {tree.map((nav) => (
            <Fragment key={nav.id}>
              <MenuRow menu={nav} nav={null} actions={actions} />
              {nav.children.map((detail) => (
                <MenuRow key={detail.id} menu={detail} nav={nav} actions={actions} />
              ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

interface MenuRowProps {
  menu: MenuItem;
  nav: MenuItem | null; // the NAV a DETAIL row sits under; null for a NAV row
  actions: (menu: MenuItem) => ReactNode;
}

function MenuRow({ menu, nav, actions }: MenuRowProps) {
  let rowClass = 'text-gray-900';
  if (!menu.isActive) {
    rowClass = 'text-gray-400';
  }
  // A DETAIL row is pushed to the right, under its NAV
  let labelClass = 'px-4 py-2';
  if (nav !== null) {
    labelClass = 'py-2 pl-10 pr-4';
  }
  return (
    <tr className={rowClass}>
      <td className={labelClass}>
        {menu.label}
        <HiddenNote menu={menu} nav={nav} />
      </td>
      <td className="px-4 py-2 font-mono text-xs">{menu.key}</td>
      <td className="px-4 py-2 font-mono text-xs">{menu.path}</td>
      <td className="px-4 py-2">
        <IconName icon={menu.icon} />
      </td>
      <td className="px-4 py-2">{menu.type}</td>
      <td className="px-4 py-2">{menu.sortOrder}</td>
      <td className="px-4 py-2">{activeText(menu.isActive)}</td>
      <td className="px-4 py-2">{actions(menu)}</td>
    </tr>
  );
}

// The server keeps a DETAIL active when its NAV is deactivated, but no sidebar shows it then
function HiddenNote({ menu, nav }: { menu: MenuItem; nav: MenuItem | null }) {
  if (nav === null || nav.isActive || !menu.isActive) {
    return null;
  }
  return <span className="block text-xs text-gray-500">hidden while {nav.label} is inactive</span>;
}

// The Heroicon's name as text, not the picture
function IconName({ icon }: { icon: string | null }) {
  if (icon === null) {
    return <span aria-label="No icon">—</span>;
  }
  return <>{icon}</>;
}

function activeText(isActive: boolean): string {
  if (isActive) {
    return 'Active';
  }
  return 'Inactive';
}
