import { describe, expect, test } from 'vitest';
import {
  COMPLIANCE,
  DASHBOARD,
  MENU_TREE,
  PATIENT_DETAIL,
  PATIENTS,
  PROTOCOL_ANALYTICS,
} from '../../test/handlers/menus';
import { detailWithoutNavWarnings, sameIds, tickedInTreeOrder } from './menuTicks';

describe('menu ticks', () => {
  test('the same ids in another order are the same', () => {
    expect(sameIds(new Set(['a', 'b']), new Set(['b', 'a']))).toBe(true);
    expect(sameIds(new Set(['a', 'b']), new Set(['a', 'c']))).toBe(false);
    expect(sameIds(new Set(['a']), new Set(['a', 'b']))).toBe(false);
  });

  test('one warning for each ticked detail without its nav', () => {
    expect(detailWithoutNavWarnings(MENU_TREE, new Set([PATIENTS.id, PATIENT_DETAIL.id]))).toEqual(
      [],
    );
    expect(
      detailWithoutNavWarnings(MENU_TREE, new Set([PATIENT_DETAIL.id, PROTOCOL_ANALYTICS.id])),
    ).toEqual([
      'Protocol analytics is ticked without Compliance. Users get it only if another of their roles gives Compliance.',
      'Patient detail is ticked without Patients. Users get it only if another of their roles gives Patients.',
    ]);
  });

  test('ticked ids follow the tree', () => {
    const ticked = new Set([PATIENT_DETAIL.id, DASHBOARD.id, COMPLIANCE.id]);
    expect(tickedInTreeOrder(MENU_TREE, ticked)).toEqual([
      DASHBOARD.id,
      COMPLIANCE.id,
      PATIENT_DETAIL.id,
    ]);
  });
});
