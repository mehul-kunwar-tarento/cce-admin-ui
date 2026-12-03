import { http, HttpResponse } from 'msw';
import type { MenuItem, MenuType } from '../../api/types';

function menu(
  id: string,
  key: string,
  label: string,
  type: MenuType,
  parentId: string | null,
  sortOrder: number,
): MenuItem {
  return {
    id: id,
    key: key,
    label: label,
    path: `/${key}`,
    icon: null,
    type: type,
    parentId: parentId,
    sortOrder: sortOrder,
    isActive: true,
    children: [],
  };
}

export const DASHBOARD = menu('11a2b3c4-d5e6-4f70-8a91-b2c3d4e5f601', 'dashboard', 'Dashboard', 'NAV', null, 10);
export const COMPLIANCE = menu('22b3c4d5-e6f7-4081-9ba2-c3d4e5f6a702', 'compliance', 'Compliance', 'NAV', null, 20);
export const PROTOCOL_ANALYTICS = menu('33c4d5e6-f7a8-4192-acb3-d4e5f6a7b803', 'protocol-analytics', 'Protocol analytics', 'DETAIL', COMPLIANCE.id, 10);
export const PATIENTS = menu('44d5e6f7-a8b9-42a3-bdc4-e5f6a7b8c904', 'patients', 'Patients', 'NAV', null, 30);
export const PATIENT_DETAIL = menu('55e6f7a8-b9c0-43b4-ced5-f6a7b8c9da05', 'patient-detail', 'Patient detail', 'DETAIL', PATIENTS.id, 10);
export const EVENTS = { ...menu('66f7a8b9-c0d1-44c5-dfe6-a7b8c9daeb06', 'events', 'Events', 'NAV', null, 40), isActive: false };

// GET /menus: each NAV with its DETAIL menus, in sidebar order, inactive ones included
export const MENU_TREE: MenuItem[] = [
  DASHBOARD,
  { ...COMPLIANCE, children: [PROTOCOL_ANALYTICS] },
  { ...PATIENTS, children: [PATIENT_DETAIL] },
  EVENTS,
];

export const menusHandlers = [
  http.get('*/admin/v1/menus', () => {
    return HttpResponse.json({ data: MENU_TREE });
  }),
];
