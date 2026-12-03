import Keycloak from 'keycloak-js';
import type { AppConfig } from '../config';

const REFRESH_EVERY_MS = 60_000;
// Refresh when the token has less than this many seconds left
const MIN_SECONDS_LEFT = 70;

let keycloak: Keycloak | undefined;

// Sends the browser to Keycloak's login page unless there is already a session.
// Resolves only when the user is logged in; the app must not render before that.
export async function initAuth(config: AppConfig): Promise<void> {
  keycloak = new Keycloak({
    url: config.keycloakUrl,
    realm: config.keycloakRealm,
    clientId: config.keycloakClientId,
  });

  const loggedIn = await keycloak.init({
    onLoad: 'login-required',
    pkceMethod: 'S256',
    checkLoginIframe: false,
    // Come back to the page the user was on
    redirectUri: window.location.href,
  });
  if (!loggedIn) {
    throw new Error('Keycloak finished without a login');
  }

  setInterval(refreshToken, REFRESH_EVERY_MS);
}

async function refreshToken(): Promise<void> {
  if (keycloak === undefined) {
    return;
  }
  try {
    await keycloak.updateToken(MIN_SECONDS_LEFT);
  } catch {
    // The session ended (e.g. signed out in another tab): log in again
    await login();
  }
}

export function getToken(): string | undefined {
  if (keycloak === undefined) {
    return undefined;
  }
  return keycloak.token;
}

// The username from the token, for when the profile from the server is not available
export function getUsername(): string {
  if (keycloak === undefined || keycloak.tokenParsed === undefined) {
    return '';
  }
  const username = keycloak.tokenParsed.preferred_username;
  if (typeof username !== 'string') {
    return '';
  }
  return username;
}

export async function login(): Promise<void> {
  if (keycloak === undefined) {
    return;
  }
  await keycloak.login();
}

export async function logout(): Promise<void> {
  if (keycloak === undefined) {
    return;
  }
  // The client accepts http://localhost:3002/* after sign-out, so the address ends with "/"
  await keycloak.logout({ redirectUri: `${window.location.origin}/` });
}
