import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { useMenuTree } from '../../hooks/useMenuTree';
import { useRoleMenus, useSaveRoleMenus } from '../../hooks/useRoleMenus';
import { useRole } from '../../hooks/useRoles';
import { FormError } from '../shared/FormError';
import { QueryState } from '../shared/QueryState';
import { RoleMenusTree } from './RoleMenusTree';

// What the last save said; it stays while the tree is rebuilt from the server
type SaveOutcome = { warnings: string[] } | { error: Error } | null;

export function RoleMenusTab() {
  const { id = '' } = useParams();
  const role = useRole(id);
  const menuTree = useMenuTree();
  const roleMenus = useRoleMenus(id);
  const saveMenus = useSaveRoleMenus();
  const [outcome, setOutcome] = useState<SaveOutcome>(null);

  async function save(menuIds: string[]) {
    setOutcome(null);
    try {
      const result = await saveMenus.mutateAsync({ roleId: id, menuIds: menuIds });
      setOutcome({ warnings: result.warnings });
    } catch (error) {
      setOutcome({ error: error as Error });
      await reloadIfRefused(error as Error);
    }
  }

  // A 400 means the screen is out of date (e.g. a menu was deleted meanwhile): load it again
  async function reloadIfRefused(error: Error) {
    if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
      await Promise.all([menuTree.refetch(), roleMenus.refetch()]);
    }
  }

  return (
    <QueryState query={role} forbiddenAction="view this role">
      {(found) => (
        <QueryState query={menuTree} forbiddenAction="view menus">
          {(tree) => (
            <QueryState query={roleMenus} forbiddenAction="view this role's menus">
              {(loaded) => (
                <div className="space-y-3">
                  {/* New data from the server gives a fresh tree, ticked as saved */}
                  <RoleMenusTree
                    key={`${menuTree.dataUpdatedAt}-${roleMenus.dataUpdatedAt}`}
                    role={found}
                    tree={tree}
                    loaded={loaded}
                    saving={saveMenus.isPending}
                    onSave={save}
                    onEdit={() => setOutcome(null)}
                  />
                  <SaveOutcomeNote outcome={outcome} />
                </div>
              )}
            </QueryState>
          )}
        </QueryState>
      )}
    </QueryState>
  );
}

function SaveOutcomeNote({ outcome }: { outcome: SaveOutcome }) {
  if (outcome === null) {
    return null;
  }
  if ('error' in outcome) {
    return <FormError error={outcome.error} forbiddenAction="change this role's menus" />;
  }
  return (
    <p role="status" className="text-sm font-medium text-green-700">
      {savedText(outcome.warnings)}
    </p>
  );
}

// "Saved." or "Saved, with 1 warning: …" / "Saved, with 2 warnings: … …"
function savedText(warnings: string[]): string {
  if (warnings.length === 0) {
    return 'Saved.';
  }
  let count = `${warnings.length} warnings`;
  if (warnings.length === 1) {
    count = '1 warning';
  }
  return `Saved, with ${count}: ${warnings.join(' ')}`;
}
