import { useMemo, useState } from 'react';
import type { MenuItem, Role, RoleMenuItem } from '../../api/types';
import { PRIMARY_BUTTON } from '../shared/formStyles';
import { UnsavedChangesGuard } from '../shared/UnsavedChangesGuard';
import { detailWithoutNavWarnings, idsOf, sameIds, tickedInTreeOrder } from './menuTicks';

const SYSTEM_NOTE =
  "System role: its menus can't be changed. SUPER_ADMIN has no insights-ui menus on purpose; give the person a second role for those.";

interface RoleMenusTreeProps {
  role: Role;
  tree: MenuItem[];
  loaded: RoleMenuItem[]; // the role's menus as last read from the server
  saving: boolean;
  onSave: (menuIds: string[]) => void;
  onEdit: () => void;
}

export function RoleMenusTree({ role, tree, loaded, saving, onSave, onEdit }: RoleMenusTreeProps) {
  const start = useMemo(() => idsOf(loaded), [loaded]);
  const [ticked, setTicked] = useState<Set<string>>(start);
  const changed = useMemo(() => !sameIds(ticked, start), [ticked, start]);
  const warnings = useMemo(() => detailWithoutNavWarnings(tree, ticked), [tree, ticked]);

  function toggle(menuId: string) {
    onEdit();
    setTicked((old) => {
      // A new Set, so React sees the change
      const next = new Set(old);
      if (next.has(menuId)) {
        next.delete(menuId);
      } else {
        next.add(menuId);
      }
      return next;
    });
  }

  return (
    <div className="rounded-md border border-gray-200 bg-white p-4">
      <h2 className="text-base font-semibold text-gray-900">Menus for {role.name}</h2>
      <p className="text-xs text-gray-500">What this role's users see in insights-ui.</p>
      <SystemNote isSystem={role.isSystem} />
      <ul className="mt-3 space-y-1">
        {tree.map((nav) => (
          <li key={nav.id}>
            <MenuBox menu={nav} ticked={ticked} disabled={role.isSystem} onToggle={toggle} />
            <ul className="ml-6 space-y-1">
              {nav.children.map((detail) => (
                <li key={detail.id}>
                  <MenuBox
                    menu={detail}
                    ticked={ticked}
                    disabled={role.isSystem}
                    onToggle={toggle}
                  />
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      <Warnings warnings={warnings} />
      <SaveMenusButton
        isSystem={role.isSystem}
        changed={changed}
        saving={saving}
        onClick={() => onSave(tickedInTreeOrder(tree, ticked))}
      />
      <UnsavedChangesGuard when={changed} tabName="Menus" />
    </div>
  );
}

function SystemNote({ isSystem }: { isSystem: boolean }) {
  if (!isSystem) {
    return null;
  }
  return <p className="mt-2 text-sm text-gray-700">{SYSTEM_NOTE}</p>;
}

interface MenuBoxProps {
  menu: MenuItem;
  ticked: Set<string>;
  disabled: boolean;
  onToggle: (menuId: string) => void;
}

function MenuBox({ menu, ticked, disabled, onToggle }: MenuBoxProps) {
  let labelClass = 'text-gray-900';
  if (!menu.isActive) {
    labelClass = 'text-gray-400';
  }
  return (
    <span className="flex items-center gap-2 text-sm">
      <label className={`flex items-center gap-2 ${labelClass}`}>
        <input
          type="checkbox"
          checked={ticked.has(menu.id)}
          disabled={disabled}
          onChange={() => onToggle(menu.id)}
        />
        {menu.label}
      </label>
      <DetailMark menu={menu} />
      <InactiveMark menu={menu} />
    </span>
  );
}

function DetailMark({ menu }: { menu: MenuItem }) {
  if (menu.type !== 'DETAIL') {
    return null;
  }
  return <span className="text-xs text-gray-400">(DETAIL)</span>;
}

function InactiveMark({ menu }: { menu: MenuItem }) {
  if (menu.isActive) {
    return null;
  }
  return (
    <span className="text-xs text-gray-400" title="Hidden from every sidebar while inactive.">
      (inactive)
    </span>
  );
}

function Warnings({ warnings }: { warnings: string[] }) {
  if (warnings.length === 0) {
    return null;
  }
  return (
    <ul aria-label="Warnings" className="mt-3 space-y-1 text-sm text-amber-800">
      {warnings.map((warning) => (
        <li key={warning}>
          <span aria-hidden="true">⚠ </span>
          {warning}
        </li>
      ))}
    </ul>
  );
}

interface SaveMenusButtonProps {
  isSystem: boolean;
  changed: boolean;
  saving: boolean;
  onClick: () => void;
}

// A system role's menus can't be changed, so it gets no Save button
function SaveMenusButton({ isSystem, changed, saving, onClick }: SaveMenusButtonProps) {
  if (isSystem) {
    return null;
  }
  let label = 'Save menus';
  if (saving) {
    label = 'Saving…';
  }
  return (
    <div className="mt-4 flex justify-end">
      <button
        type="button"
        onClick={onClick}
        disabled={!changed || saving}
        className={PRIMARY_BUTTON}
      >
        {label}
      </button>
    </div>
  );
}
