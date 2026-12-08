import { http, HttpResponse } from 'msw';
import type { MenuItem, MenuRequest, MenuType } from '../../api/types';
import { gatewayForbidden, serviceError, UUID_PATTERN } from './answers';

const MENUS_PATH = '*/admin/v1/menus';
const MENU_PATH = '*/admin/v1/menus/:id';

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
  http.get(MENUS_PATH, () => {
    return HttpResponse.json({ data: MENU_TREE });
  }),
];

export function menusForbiddenByGateway() {
  return http.get(MENUS_PATH, () => {
    return gatewayForbidden();
  });
}

// ---- The real seed: the 12 menus every local database starts with, copied exactly ----

function seedId(number: number): string {
  return `5eed0000-0000-4000-8000-${String(number).padStart(12, '0')}`;
}

function seedMenu(
  number: number,
  key: string,
  label: string,
  path: string,
  icon: string | null,
  type: MenuType,
  parentId: string | null,
  sortOrder: number,
): MenuItem {
  return {
    id: seedId(number),
    key: key,
    label: label,
    path: path,
    icon: icon,
    type: type,
    parentId: parentId,
    sortOrder: sortOrder,
    isActive: true,
    children: [],
  };
}

export const SEED_DASHBOARD = seedMenu(1, 'dashboard', 'Dashboard', '/', 'ChartBarIcon', 'NAV', null, 10);
export const SEED_COMPLIANCE = seedMenu(2, 'compliance', 'Compliance', '/compliance', 'ClipboardDocumentCheckIcon', 'NAV', null, 20);
export const SEED_PROTOCOL_DETAIL = seedMenu(3, 'protocol-detail', 'Protocol analytics', '/compliance/protocols/:id', null, 'DETAIL', SEED_COMPLIANCE.id, 21);
export const SEED_FACILITIES = seedMenu(4, 'facilities', 'Facilities', '/facilities', 'BuildingOffice2Icon', 'NAV', null, 30);
export const SEED_PRACTITIONERS = seedMenu(5, 'practitioners', 'Practitioners', '/practitioners', 'UserGroupIcon', 'NAV', null, 40);
export const SEED_DEVIATIONS = seedMenu(6, 'deviations', 'Deviations', '/deviations', 'ExclamationTriangleIcon', 'NAV', null, 50);
export const SEED_PATIENTS = seedMenu(7, 'patients', 'Patients', '/compliance/patients', 'ClipboardDocumentCheckIcon', 'NAV', null, 60);
export const SEED_PATIENT_DETAIL = seedMenu(8, 'patient-detail', 'Patient detail', '/compliance/patients/:id', null, 'DETAIL', SEED_PATIENTS.id, 61);
export const SEED_INTELLIGENCE = seedMenu(9, 'intelligence', 'Intelligence', '/intelligence', 'BoltIcon', 'NAV', null, 70);
export const SEED_EVENTS = seedMenu(10, 'events', 'Events', '/events', 'SignalIcon', 'NAV', null, 80);
export const SEED_INGESTION = seedMenu(11, 'ingestion', 'Ingestion', '/ingestion', 'CogIcon', 'NAV', null, 90);
export const SEED_EXPORTS = seedMenu(12, 'exports', 'Exports', '/exports', 'ArrowDownTrayIcon', 'NAV', null, 100);

// Flat, as stored; GET /menus builds the tree from it
export const SEED_MENUS: MenuItem[] = [
  SEED_DASHBOARD,
  SEED_COMPLIANCE,
  SEED_PROTOCOL_DETAIL,
  SEED_FACILITIES,
  SEED_PRACTITIONERS,
  SEED_DEVIATIONS,
  SEED_PATIENTS,
  SEED_PATIENT_DETAIL,
  SEED_INTELLIGENCE,
  SEED_EVENTS,
  SEED_INGESTION,
  SEED_EXPORTS,
];

function findById(menus: MenuItem[], id: string | null): MenuItem | undefined {
  for (const menu of menus) {
    if (menu.id === id) {
      return menu;
    }
  }
  return undefined;
}

// The server's sidebar order: sortOrder, then key
function bySidebarOrder(a: MenuItem, b: MenuItem): number {
  if (a.sortOrder !== b.sortOrder) {
    return a.sortOrder - b.sortOrder;
  }
  if (a.key < b.key) {
    return -1;
  }
  return 1;
}

// GET /menus as the server builds it: each NAV with its DETAIL menus in children, inactive ones
// included. A DETAIL whose NAV is missing is shown at the top rather than hidden
function treeOf(menus: MenuItem[]): MenuItem[] {
  const sorted = [...menus].sort(bySidebarOrder);
  const navs: MenuItem[] = [];
  for (const menu of sorted) {
    if (menu.type === 'NAV') {
      navs.push({ ...menu, children: [] });
    }
  }
  for (const menu of sorted) {
    if (menu.type === 'DETAIL') {
      const parent = findById(navs, menu.parentId);
      if (parent === undefined) {
        navs.push({ ...menu, children: [] });
      } else {
        parent.children.push({ ...menu, children: [] });
      }
    }
  }
  return navs;
}

// ---- Fixed texts of the service ----

export const MENU_TEXTS = {
  keyChanged:
    'Menu key cannot be changed (consoles find their screens by it). To use a different key, create a new menu. Nothing was changed.',
  isActiveMissing: 'Invalid request: isActive must not be null.',
  ownParent: 'A menu cannot be its own parent.',
  navWithParent: 'A NAV menu has no parent; leave parentId empty.',
  detailWithoutParent: 'A DETAIL menu needs a NAV parent in parentId.',
};

export function duplicateKeyText(key: string): string {
  return `A menu with key '${key}' already exists.`;
}

export function unknownParentText(id: string): string {
  return `parentId ${id} is not a menu.`;
}

export function parentIsDetailText(key: string): string {
  return `The parent of a DETAIL menu must be a NAV menu; '${key}' is a DETAIL.`;
}

export function hasDetailsText(key: string): string {
  return `'${key}' has DETAIL menus under it, so it can't become a DETAIL. Move or delete them first. Nothing was changed.`;
}

export function menuNotFoundText(id: string): string {
  return `No menu with id ${id}.`;
}

// ---- Saves that really change the menus ----

// The id the fake service gives a newly created menu
export const NEW_MENU_ID = 'b7e1c3a5-9d2f-4e6b-8a0c-2f4d6b8e0a17';

// What a browser may send; isActive can be missing, which only an edit refuses
type MenuBody = Omit<MenuRequest, 'isActive'> & { isActive?: boolean | null };

function refused(message: string) {
  return serviceError(400, 'VALIDATION_ERROR', message);
}

function findByKey(menus: MenuItem[], key: string): MenuItem | undefined {
  for (const menu of menus) {
    if (menu.key === key) {
      return menu;
    }
  }
  return undefined;
}

function hasDetails(menus: MenuItem[], id: string): boolean {
  for (const menu of menus) {
    if (menu.parentId === id) {
      return true;
    }
  }
  return false;
}

// As the server: a blank icon is saved as none
function iconOrNone(icon: string | null): string | null {
  if (icon === null || icon.trim() === '') {
    return null;
  }
  return icon;
}

function savedMenu(id: string, body: MenuBody, isActive: boolean): MenuItem {
  return {
    id: id,
    key: body.key,
    label: body.label,
    path: body.path,
    icon: iconOrNone(body.icon),
    type: body.type,
    parentId: body.parentId,
    sortOrder: body.sortOrder,
    isActive: isActive,
    children: [],
  };
}

// The parent rules, the same on create and edit: the message, or undefined when they pass
function parentProblem(menus: MenuItem[], body: MenuBody): string | undefined {
  if (body.type === 'NAV') {
    if (body.parentId !== null) {
      return MENU_TEXTS.navWithParent;
    }
    return undefined;
  }
  if (body.parentId === null) {
    return MENU_TEXTS.detailWithoutParent;
  }
  const parent = findById(menus, body.parentId);
  if (parent === undefined) {
    return unknownParentText(body.parentId);
  }
  if (parent.type !== 'NAV') {
    return parentIsDetailText(parent.key);
  }
  return undefined;
}

// The server's checks in its order (after its shape checks, which the browser's rules copy); the
// first problem stops it and nothing is saved
function createAnswer(menus: MenuItem[], body: MenuBody) {
  if (findByKey(menus, body.key) !== undefined) {
    return serviceError(409, 'DUPLICATE_MENU_KEY', duplicateKeyText(body.key));
  }
  const problem = parentProblem(menus, body);
  if (problem !== undefined) {
    return refused(problem);
  }
  // Left out of a new menu means active
  let isActive = true;
  if (body.isActive === false) {
    isActive = false;
  }
  const created = savedMenu(NEW_MENU_ID, body, isActive);
  menus.push(created);
  return HttpResponse.json({ data: created }, { status: 201 });
}

function updateAnswer(menus: MenuItem[], id: string, body: MenuBody) {
  if (!UUID_PATTERN.test(id)) {
    return refused('Invalid request: id has an invalid value.');
  }
  const menu = findById(menus, id);
  if (menu === undefined) {
    return serviceError(404, 'MENU_NOT_FOUND', menuNotFoundText(id));
  }
  if (body.key !== menu.key) {
    return refused(MENU_TEXTS.keyChanged);
  }
  if (body.isActive === undefined || body.isActive === null) {
    return refused(MENU_TEXTS.isActiveMissing);
  }
  if (body.parentId === id) {
    return refused(MENU_TEXTS.ownParent);
  }
  const problem = parentProblem(menus, body);
  if (problem !== undefined) {
    return refused(problem);
  }
  if (body.type === 'DETAIL' && hasDetails(menus, id)) {
    return refused(hasDetailsText(menu.key));
  }
  const changed = savedMenu(id, body, body.isActive);
  menus[menus.indexOf(menu)] = changed;
  return HttpResponse.json({ data: changed });
}

// Menus whose saves really change them: later reads of GET /menus show what was saved
export function savingMenus(start: MenuItem[]) {
  const menus: MenuItem[] = [...start];
  return [
    http.get(MENUS_PATH, () => {
      return HttpResponse.json({ data: treeOf(menus) });
    }),
    http.post(MENUS_PATH, async ({ request }) => {
      const body = (await request.json()) as MenuBody;
      return createAnswer(menus, body);
    }),
    http.put(MENU_PATH, async ({ request, params }) => {
      const body = (await request.json()) as MenuBody;
      return updateAnswer(menus, String(params.id), body);
    }),
  ];
}
