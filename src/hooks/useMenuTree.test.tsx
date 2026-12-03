import { waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { renderHookWithProviders } from '../test/renderHookWithProviders';
import { useMenuTree } from './useMenuTree';

describe('useMenuTree', () => {
  test('returns each NAV with its DETAIL menus', async () => {
    const { result } = renderHookWithProviders(() => useMenuTree());

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const tree = result.current.data ?? [];
    expect(tree.map((menu) => menu.key)).toEqual(['dashboard', 'compliance', 'patients', 'events']);
    expect(tree[2].children.map((menu) => menu.key)).toEqual(['patient-detail']);
    expect(tree[3].isActive).toBe(false);
  });
});
