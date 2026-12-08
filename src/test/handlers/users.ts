import { http, HttpResponse } from 'msw';
import type {
  CreateUserRequest,
  Role,
  UpdateUserRequest,
  User,
  UserRoleRef,
  UserStatus,
} from '../../api/types';
import { gatewayForbidden, serviceError } from './answers';
import { SUPERADMIN } from './me';
import { DOCTOR, NURSE, numberParam, ROLES, SUPER_ADMIN_ROLE } from './roles';

const USERS_PATH = '*/admin/v1/users';
const USER_PATH = '*/admin/v1/users/:id';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATUSES: string[] = ['ACTIVE', 'INACTIVE', 'LOCKED'];

// A sample of Keycloak's reason; the service puts it inside its own message
export const KEYCLOAK_REASON = 'Connection refused';

// The id the fake service gives a newly created user
export const NEW_USER_ID = 'd2a4c6e8-0b1d-4f3a-9c5e-7a9b1d3f5e68';

export function roleRef(role: Role): UserRoleRef {
  return { id: role.id, name: role.name, displayName: role.displayName };
}

// The same id as GET /me, so this row is the caller's own
export const SUPERADMIN_USER: User = {
  id: SUPERADMIN.id,
  username: 'superadmin',
  email: 'superadmin@cce.local',
  firstName: 'Super',
  lastName: 'Admin',
  status: 'ACTIVE',
  roles: [roleRef(SUPER_ADMIN_ROLE)],
  facilityScope: null,
  lastLoginAt: '2026-12-03T21:03:28Z',
  createdAt: '2026-11-26T07:26:23.375001Z',
};

export const ALICE: User = {
  id: '86ef64f4-ee0d-4a41-93ed-a5a63b75ac5f',
  username: 'alice',
  email: 'alice.o@example.org',
  firstName: 'Alicia',
  lastName: 'Otieno',
  status: 'ACTIVE',
  roles: [roleRef(DOCTOR), roleRef(NURSE)],
  facilityScope: 'KE-002',
  lastLoginAt: '2026-11-29T21:18:01Z',
  createdAt: '2026-11-27T21:36:22.303927Z',
};

// The backend's own test users, each with a facility-admin role made for it (not in ROLES)
function s3User(number: string, id: string, roleId: string, lastLoginAt: string | null): User {
  return {
    id: id,
    username: `s3_user_${number}`,
    email: `s3_user_${number}@cce.local`,
    firstName: 'S3',
    lastName: 'User',
    status: 'ACTIVE',
    roles: [
      { id: roleId, name: `FACILITY_ADMIN_${number}`, displayName: `Facility Admin ${number}` },
    ],
    facilityScope: null,
    lastLoginAt: lastLoginAt,
    createdAt: '2026-12-01T05:45:37.458625Z',
  };
}

// The user who has never reached the service after a browser login
export const NEVER_LOGGED_IN = s3User(
  '1796103955843',
  '6963d0b9-fb1b-4738-8651-058c3d091c81',
  '104a2051-c958-4c61-9cf1-5519f33b58fe',
  null,
);

// The six local users, A→Z by username as the service sorts them
export const USERS: User[] = [
  ALICE,
  s3User(
    '1796103935743',
    'b456c14f-114e-437a-873e-6b27c00a50bf',
    '9db8b3d9-0dcb-4d66-b1bc-5a7c22c87c48',
    '2026-12-01T05:45:37Z',
  ),
  NEVER_LOGGED_IN,
  s3User(
    '1796103969192',
    'b4268b48-4ed2-4095-81b9-bec76ae212e7',
    '6e0f36ca-8a96-4010-97ab-60bbdb6858c2',
    '2026-12-01T05:46:10Z',
  ),
  s3User(
    '1796103976187',
    'f179451a-8fc2-4b33-b3b6-4edc7dd61d9f',
    'bc8c814a-5401-42ee-a2e0-7e9911974d51',
    '2026-12-01T05:46:17Z',
  ),
  SUPERADMIN_USER,
];

// ---- Reads ----

export function userNotFound(id: string) {
  return serviceError(404, 'USER_NOT_FOUND', `No user with id ${id}.`);
}

function invalidValue(name: string) {
  return serviceError(400, 'VALIDATION_ERROR', `Invalid request: ${name} has an invalid value.`);
}

function matchesSearch(user: User, q: string): boolean {
  const wanted = q.toLowerCase();
  const fields = [user.username, user.firstName, user.lastName, user.email];
  for (const field of fields) {
    if (field.toLowerCase().includes(wanted)) {
      return true;
    }
  }
  return false;
}

function holdsRole(user: User, roleId: string): boolean {
  for (const role of user.roles) {
    if (role.id === roleId) {
      return true;
    }
  }
  return false;
}

// Every given filter must match (AND); a blank search is no search
function matchesFilters(user: User, url: URL): boolean {
  const q = url.searchParams.get('q');
  if (q !== null && q.trim() !== '' && !matchesSearch(user, q)) {
    return false;
  }
  const status = url.searchParams.get('status');
  if (status !== null && user.status !== status) {
    return false;
  }
  const roleId = url.searchParams.get('roleId');
  if (roleId !== null && !holdsRole(user, roleId)) {
    return false;
  }
  const facilityScope = url.searchParams.get('facilityScope');
  if (facilityScope !== null && user.facilityScope !== facilityScope) {
    return false;
  }
  return true;
}

// The name of a filter the service would refuse, if any
function refusedFilter(url: URL): string | undefined {
  const status = url.searchParams.get('status');
  if (status !== null && !STATUSES.includes(status)) {
    return 'status';
  }
  const roleId = url.searchParams.get('roleId');
  if (roleId !== null && !UUID_PATTERN.test(roleId)) {
    return 'roleId';
  }
  return undefined;
}

function listAnswer(users: User[], request: Request) {
  const url = new URL(request.url);
  const refused = refusedFilter(url);
  if (refused !== undefined) {
    return invalidValue(refused);
  }
  const matching: User[] = [];
  for (const user of users) {
    if (matchesFilters(user, url)) {
      matching.push(user);
    }
  }
  const page = numberParam(url, 'page', 1);
  const pageSize = numberParam(url, 'pageSize', 20);
  const start = (page - 1) * pageSize;
  return HttpResponse.json({
    data: matching.slice(start, start + pageSize),
    pagination: { page: page, pageSize: pageSize, total: matching.length },
  });
}

function findUser(users: User[], id: string): User | undefined {
  for (const user of users) {
    if (user.id === id) {
      return user;
    }
  }
  return undefined;
}

// Like the service: an id that is not a UUID is a 400, an unknown one a 404
function oneUserAnswer(users: User[], id: string) {
  if (!UUID_PATTERN.test(id)) {
    return invalidValue('id');
  }
  const found = findUser(users, id);
  if (found === undefined) {
    return userNotFound(id);
  }
  return HttpResponse.json({ data: found });
}

// The service's reads over the given users: the list with filters and pages, and one user by id
export function servedUsers(users: User[]) {
  return [
    http.get(USERS_PATH, ({ request }) => {
      return listAnswer(users, request);
    }),
    http.get(USER_PATH, ({ params }) => {
      return oneUserAnswer(users, String(params.id));
    }),
  ];
}

export const usersHandlers = servedUsers(USERS);

export function usersForbiddenByGateway() {
  return http.get(USERS_PATH, () => {
    return gatewayForbidden();
  });
}

// ---- Fixed texts of the service ----

export const OWN_STATUS = "You can't change your own status. Ask another administrator.";
export const OWN_ROLES = "You can't change your own roles. Ask another administrator.";
export const NOT_ACTIVE = 'Activate the user first.';

function unknownRolesAnswer(ids: string[], nothingDone: string) {
  return serviceError(
    400,
    'VALIDATION_ERROR',
    `Unknown role id(s): ${ids.join(', ')}. ${nothingDone}`,
  );
}

// ---- Saves that really change the users ----

// As the service cleans username and email before saving
function cleaned(text: string): string {
  return text.trim().toLowerCase();
}

function byUsername(a: User, b: User): number {
  return a.username.localeCompare(b.username);
}

// The given role ids as the roles they name, A→Z; ids that name no role are listed apart
function rolesOf(roleIds: string[]): { refs: UserRoleRef[]; unknown: string[] } {
  const refs: UserRoleRef[] = [];
  const known = new Set<string>();
  for (const role of ROLES) {
    known.add(role.id);
    if (roleIds.includes(role.id)) {
      refs.push(roleRef(role));
    }
  }
  const unknown: string[] = [];
  for (const id of roleIds) {
    if (!known.has(id) && !unknown.includes(id)) {
      unknown.push(id);
    }
  }
  unknown.sort();
  return { refs: refs, unknown: unknown };
}

// Replaces the user with the changed one and answers with it, as GET /users/{id} would
function changeUser(users: User[], id: string, change: (user: User) => User) {
  for (let i = 0; i < users.length; i++) {
    if (users[i].id === id) {
      users[i] = change(users[i]);
      return HttpResponse.json({ data: users[i] });
    }
  }
  return userNotFound(id);
}

function facilityOrNone(facilityScope: string | undefined): string | null {
  if (facilityScope === undefined) {
    return null;
  }
  return facilityScope;
}

function createAnswer(users: User[], body: CreateUserRequest) {
  const roles = rolesOf(body.roleIds);
  if (roles.unknown.length > 0) {
    return unknownRolesAnswer(roles.unknown, 'Nothing was created.');
  }
  const created: User = {
    id: NEW_USER_ID,
    username: cleaned(body.username),
    email: cleaned(body.email),
    firstName: body.firstName,
    lastName: body.lastName,
    status: 'ACTIVE',
    roles: roles.refs,
    facilityScope: facilityOrNone(body.facilityScope),
    lastLoginAt: null,
    createdAt: '2026-12-08T10:00:00.000000Z',
  };
  users.push(created);
  users.sort(byUsername);
  const answer = {
    id: created.id,
    username: created.username,
    email: created.email,
    status: created.status,
    roles: created.roles,
  };
  return HttpResponse.json({ data: answer }, { status: 201 });
}

function profileAnswer(users: User[], id: string, body: UpdateUserRequest) {
  return changeUser(users, id, (user) => {
    return {
      ...user,
      firstName: body.firstName,
      lastName: body.lastName,
      email: cleaned(body.email),
      facilityScope: body.facilityScope,
    };
  });
}

function statusAnswer(users: User[], id: string, status: UserStatus) {
  if (id === SUPERADMIN.id) {
    return serviceError(400, 'VALIDATION_ERROR', OWN_STATUS);
  }
  return changeUser(users, id, (user) => {
    return { ...user, status: status };
  });
}

function rolesAnswer(users: User[], id: string, roleIds: string[]) {
  if (id === SUPERADMIN.id) {
    return serviceError(400, 'VALIDATION_ERROR', OWN_ROLES);
  }
  const roles = rolesOf(roleIds);
  if (roles.unknown.length > 0) {
    return unknownRolesAnswer(roles.unknown, 'Nothing was changed.');
  }
  return changeUser(users, id, (user) => {
    return { ...user, roles: roles.refs };
  });
}

function resetAnswer(users: User[], id: string) {
  const found = findUser(users, id);
  if (found === undefined) {
    return userNotFound(id);
  }
  if (found.status !== 'ACTIVE') {
    return serviceError(400, 'VALIDATION_ERROR', NOT_ACTIVE);
  }
  return new HttpResponse(null, { status: 204 });
}

// Users whose saves really change them: later reads return what was saved. The caller is the
// super admin, so changing its own status or roles is refused, as by the service.
export function savingUsers(start: User[]) {
  const users: User[] = [...start];
  return [
    ...servedUsers(users),
    http.post(USERS_PATH, async ({ request }) => {
      const body = (await request.json()) as CreateUserRequest;
      return createAnswer(users, body);
    }),
    http.put(USER_PATH, async ({ request, params }) => {
      const body = (await request.json()) as UpdateUserRequest;
      return profileAnswer(users, String(params.id), body);
    }),
    http.patch(`${USER_PATH}/status`, async ({ request, params }) => {
      const body = (await request.json()) as { status: UserStatus };
      return statusAnswer(users, String(params.id), body.status);
    }),
    http.put(`${USER_PATH}/roles`, async ({ request, params }) => {
      const body = (await request.json()) as { roleIds: string[] };
      return rolesAnswer(users, String(params.id), body.roleIds);
    }),
    http.post(`${USER_PATH}/reset-password`, ({ params }) => {
      return resetAnswer(users, String(params.id));
    }),
  ];
}

// ---- One-shot refusals, word for word from the service ----

type SaveMethod = 'post' | 'put' | 'patch';

function refusal(method: SaveMethod, path: string, status: number, code: string, message: string) {
  return http[method](path, () => {
    return serviceError(status, code, message);
  });
}

// POST /users
export function createEmailInUse(email: string) {
  return refusal(
    'post',
    USERS_PATH,
    409,
    'EMAIL_IN_USE',
    `Email ${email} is already used by another user.`,
  );
}

export function createEmailInKeycloak() {
  return refusal(
    'post',
    USERS_PATH,
    409,
    'EMAIL_IN_USE',
    "Keycloak already has an account with this username or email that this service doesn't know. An operator must remove or link it.",
  );
}

export function createUsernameTaken(username: string) {
  return refusal(
    'post',
    USERS_PATH,
    409,
    'USERNAME_IN_USE',
    `Username ${username} is already taken.`,
  );
}

// e.g. "username error-invalid-length"
export function createRefusedByKeycloak(detail: string) {
  return refusal(
    'post',
    USERS_PATH,
    400,
    'VALIDATION_ERROR',
    `Keycloak refused the user: ${detail}. Nothing was created.`,
  );
}

export const CREATE_502 = {
  accountNotCreated: `User was not created. Keycloak could not create the account: ${KEYCLOAK_REASON}. Nothing was changed. Try again.`,
  rolesNotAssigned:
    'User was not created. The Keycloak account was created but assigning its realm roles failed: Keycloak has no realm role NURSE; it has been removed again. Nothing was changed.',
  notSaved:
    'User was not created. The Keycloak account was created but saving the user failed; it has been removed again. Nothing was changed. Try again.',
  accountLeft:
    'User was not created. The Keycloak account 5b1e7d3a-2c4f-4e6a-8b0d-1f3a5c7e9b2d was created but could not be removed. An operator must delete it in Keycloak before retrying with the same username/email.',
};

export function createFailed(message: string) {
  return refusal('post', USERS_PATH, 502, 'KEYCLOAK_SYNC_FAILED', message);
}

// PUT /users/{id}
export function profileEmailInUse(email: string) {
  return refusal(
    'put',
    USER_PATH,
    409,
    'EMAIL_IN_USE',
    `Email ${email} is already used by another user.`,
  );
}

export function profileEmailInKeycloak() {
  return refusal(
    'put',
    USER_PATH,
    409,
    'EMAIL_IN_USE',
    "Keycloak already has an account with this email that this service doesn't know. An operator must remove or link it. Nothing was changed.",
  );
}

// e.g. "firstName error-invalid-character"
export function profileRefusedByKeycloak(detail: string) {
  return refusal(
    'put',
    USER_PATH,
    400,
    'VALIDATION_ERROR',
    `Keycloak refused the change: ${detail}. Nothing was changed.`,
  );
}

export const PROFILE_502 = {
  notChanged: `Profile not changed. Keycloak error: ${KEYCLOAK_REASON}. Nothing was changed.`,
  partly:
    'Profile only partly applied: Keycloak has the new values, the user record does not. An operator must fix it.',
};

export function profileFailed(message: string) {
  return refusal('put', USER_PATH, 502, 'KEYCLOAK_SYNC_FAILED', message);
}

// PATCH /users/{id}/status
export function statusRefused(message: string) {
  return refusal('patch', `${USER_PATH}/status`, 400, 'VALIDATION_ERROR', message);
}

export const STATUS_502 = {
  notChanged: `Status not changed. Keycloak error: ${KEYCLOAK_REASON}. Nothing was changed.`,
  partly:
    'Status change only partly applied: Keycloak account disabled, user record still ACTIVE. Keycloak and the user record now differ; an operator must fix it.',
};

export function statusFailed(message: string) {
  return refusal('patch', `${USER_PATH}/status`, 502, 'KEYCLOAK_SYNC_FAILED', message);
}

// PUT /users/{id}/roles
export function rolesRefused(message: string) {
  return refusal('put', `${USER_PATH}/roles`, 400, 'VALIDATION_ERROR', message);
}

export const ROLES_502 = {
  notChanged: `Roles not changed. Keycloak error: ${KEYCLOAK_REASON}. Nothing was changed.`,
  partly:
    'Role change only partly applied in Keycloak. Keycloak and the user record now differ; an operator must fix it.',
};

export function rolesFailed(message: string) {
  return refusal('put', `${USER_PATH}/roles`, 502, 'KEYCLOAK_SYNC_FAILED', message);
}

// POST /users/{id}/reset-password
export function resetSent() {
  return http.post(`${USER_PATH}/reset-password`, () => {
    return new HttpResponse(null, { status: 204 });
  });
}

export function resetRefused() {
  return refusal('post', `${USER_PATH}/reset-password`, 400, 'VALIDATION_ERROR', NOT_ACTIVE);
}

export const RESET_502 =
  "Password reset email not sent. Keycloak error: Failed to send execute actions email: Invalid sender address 'null'.";

export function resetFailed() {
  return refusal('post', `${USER_PATH}/reset-password`, 502, 'KEYCLOAK_SYNC_FAILED', RESET_502);
}

// The given number of users, user_001 and on, for paging; all ACTIVE nurses, never logged in
export function manyUsers(count: number): User[] {
  const users: User[] = [];
  for (let i = 1; i <= count; i++) {
    const number = String(i).padStart(3, '0');
    users.push({
      id: `00000000-0000-4000-8000-000000000${number}`,
      username: `user_${number}`,
      email: `user_${number}@cce.local`,
      firstName: 'User',
      lastName: number,
      status: 'ACTIVE',
      roles: [roleRef(NURSE)],
      facilityScope: null,
      lastLoginAt: null,
      createdAt: '2026-12-01T08:00:00.000000Z',
    });
  }
  return users;
}
