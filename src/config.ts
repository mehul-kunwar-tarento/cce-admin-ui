// The app's settings, read when it is built (or when `npm run dev` starts).
export interface AppConfig {
  keycloakUrl: string;
  keycloakRealm: string;
  keycloakClientId: string;
  apiBaseUrl: string;
}

// `import.meta.env` has some true/false values too, so the values are `unknown` here.
type EnvValues = Record<string, unknown>;

function readText(env: EnvValues, name: string): string {
  const value = env[name];
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim();
}

export function readApiBaseUrl(env: EnvValues): string {
  return readText(env, 'VITE_API_BASE_URL');
}

export function readConfig(env: EnvValues, siteAddress: string): AppConfig {
  const realm = readText(env, 'VITE_KEYCLOAK_REALM');
  if (realm === '') {
    throw new Error('Missing setting VITE_KEYCLOAK_REALM');
  }

  let keycloakUrl = readText(env, 'VITE_KEYCLOAK_URL');
  if (keycloakUrl === '') {
    keycloakUrl = `${siteAddress}/auth`;
  }

  let clientId = readText(env, 'VITE_KEYCLOAK_CLIENT_ID');
  if (clientId === '') {
    clientId = 'cce-admin-ui';
  }

  return {
    keycloakUrl: keycloakUrl,
    keycloakRealm: realm,
    keycloakClientId: clientId,
    apiBaseUrl: readApiBaseUrl(env),
  };
}
