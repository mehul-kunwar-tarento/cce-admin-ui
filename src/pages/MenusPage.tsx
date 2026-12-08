import { useState } from 'react';
import { MenuNoteBox } from '../components/menus/MenuNoteBox';
import type { MenuNote } from '../components/menus/MenuNoteBox';
import { MenuRowActions } from '../components/menus/MenuRowActions';
import { MenuTree } from '../components/menus/MenuTree';
import { QueryState } from '../components/shared/QueryState';
import { useMenuTree } from '../hooks/useMenuTree';

const HINT = "A menu here describes an insights-ui screen. Adding one doesn't create the screen.";

export function MenusPage() {
  const menuTree = useMenuTree();
  const [note, setNote] = useState<MenuNote>(null);

  return (
    <section className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Menus</h1>
        <p className="mt-1 text-sm text-gray-500">The screens of insights-ui.</p>
      </div>
      <p className="text-sm text-gray-700">
        <span aria-hidden="true">ⓘ </span>
        {HINT}
      </p>
      <MenuNoteBox note={note} />
      <QueryState query={menuTree} forbiddenAction="view menus">
        {(tree) => (
          <MenuTree
            tree={tree}
            actions={(menu) => <MenuRowActions menu={menu} onNote={setNote} />}
          />
        )}
      </QueryState>
    </section>
  );
}
