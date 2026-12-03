import { getToken, login } from '../auth/keycloak';
import { readApiBaseUrl } from '../config';
import type { Page } from './types';

const BASE_URL = `${readApiBaseUrl(import.meta.env)}/admin/v1`;
const NETWORK_MESSAGE = 'Could not reach the server. Is the gateway running?';

// When a 401 last sent the user to log in again. A second 401 soon after means the server
// refuses even a fresh token, so we stop instead of sending the browser back and forth.
const LOGIN_AGAIN_KEY = 'cce-admin-ui.loginAgainAt';
const LOGIN_AGAIN_PAUSE_MS = 60_000;

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

// Query values; undefined or empty ones are left out of the address
export type QueryParams = Record<string, string | number | undefined>;

interface DataBody<T> {
  data: T;
}

interface PageBody<T> {
  data: T[];
  pagination: { page: number; pageSize: number; total: number };
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function textOr(value: unknown, fallback: string): string {
  if (typeof value === 'string' && value !== '') {
    return value;
  }
  return fallback;
}

function buildUrl(path: string, params?: QueryParams): string {
  // The second argument is used only when BASE_URL is empty (the app's own address)
  const url = new URL(`${BASE_URL}${path}`, window.location.origin);
  if (params !== undefined) {
    for (const [name, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(name, String(value));
      }
    }
  }
  return url.toString();
}

function buildHeaders(hasBody: boolean): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  const token = getToken();
  if (token !== undefined) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (hasBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

// The body as JSON, or undefined when it is not JSON (e.g. an HTML error page from a proxy)
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return undefined;
  }
}

// The gateway's own bodies have a word in "error": {"error":"Forbidden","message":…,"status":403}
function gatewayCode(status: number): string {
  if (status === 401) {
    return 'UNAUTHENTICATED';
  }
  if (status === 403) {
    return 'FORBIDDEN';
  }
  return `HTTP_${status}`;
}

function errorFromBody(status: number, body: unknown): ApiError {
  if (!isObject(body)) {
    return new ApiError(status, 'NETWORK_ERROR', NETWORK_MESSAGE);
  }
  const fallbackMessage = `The server answered with HTTP ${status}.`;
  const error = body.error;

  // The admin service: {"error":{"code":…,"message":…}}
  if (isObject(error)) {
    return new ApiError(
      status,
      textOr(error.code, `HTTP_${status}`),
      textOr(error.message, fallbackMessage),
    );
  }
  // The gateway's 401 / 403
  if (typeof error === 'string') {
    return new ApiError(status, gatewayCode(status), textOr(body.message, fallbackMessage));
  }
  // Any other JSON, e.g. the gateway's {"message":"Invalid Authorization header","status":500}
  return new ApiError(status, `HTTP_${status}`, textOr(body.message, fallbackMessage));
}

function sentToLoginRecently(): boolean {
  const saved = sessionStorage.getItem(LOGIN_AGAIN_KEY);
  if (saved === null) {
    return false;
  }
  return Date.now() - Number(saved) < LOGIN_AGAIN_PAUSE_MS;
}

// A 401 means the token is no longer accepted (e.g. the session ended elsewhere): log in again.
// The browser is leaving for the login page, so this call never finishes and no screen shows an error.
function logInAgain(): Promise<never> {
  sessionStorage.setItem(LOGIN_AGAIN_KEY, String(Date.now()));
  login();
  return new Promise(() => {});
}

async function send(
  method: string,
  path: string,
  params?: QueryParams,
  body?: unknown,
): Promise<unknown> {
  const hasBody = body !== undefined;
  const options: RequestInit = { method: method, headers: buildHeaders(hasBody) };
  if (hasBody) {
    options.body = JSON.stringify(body);
  }

  let response: Response;
  try {
    response = await fetch(buildUrl(path, params), options);
  } catch {
    // No answer at all
    throw new ApiError(0, 'NETWORK_ERROR', NETWORK_MESSAGE);
  }

  // 204 No Content: nothing to read
  if (response.status === 204) {
    return undefined;
  }

  const json = await readJson(response);
  if (response.ok) {
    if (json === undefined) {
      throw new ApiError(response.status, 'NETWORK_ERROR', NETWORK_MESSAGE);
    }
    return json;
  }

  const error = errorFromBody(response.status, json);
  if (error.code === 'UNAUTHENTICATED' && !sentToLoginRecently()) {
    return logInAgain();
  }
  throw error;
}

async function sendForData<T>(method: string, path: string, body?: unknown): Promise<T> {
  const json = await send(method, path, undefined, body);
  if (json === undefined) {
    // 204: callers of such endpoints use T = void
    return undefined as T;
  }
  return (json as DataBody<T>).data;
}

export async function apiGet<T>(path: string, params?: QueryParams): Promise<T> {
  const json = await send('GET', path, params);
  return (json as DataBody<T>).data;
}

export async function apiGetPage<T>(path: string, params?: QueryParams): Promise<Page<T>> {
  const json = (await send('GET', path, params)) as PageBody<T>;
  return {
    items: json.data,
    page: json.pagination.page,
    pageSize: json.pagination.pageSize,
    total: json.pagination.total,
  };
}

export function apiPost<T>(path: string, body?: unknown): Promise<T> {
  return sendForData<T>('POST', path, body);
}

export function apiPut<T>(path: string, body: unknown): Promise<T> {
  return sendForData<T>('PUT', path, body);
}

export function apiPatch<T>(path: string, body: unknown): Promise<T> {
  return sendForData<T>('PATCH', path, body);
}

export async function apiDelete(path: string): Promise<void> {
  await send('DELETE', path);
}
