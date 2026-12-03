import { describe, expect, test } from 'vitest';
import { readConfig } from './config';

const SITE = 'http://localhost:3002';

describe('readConfig', () => {
  test('realm is required', () => {
    expect(() => readConfig({}, SITE)).toThrow('Missing setting VITE_KEYCLOAK_REALM');
  });

  test('blank realm counts as missing', () => {
    expect(() => readConfig({ VITE_KEYCLOAK_REALM: '   ' }, SITE)).toThrow(
      'Missing setting VITE_KEYCLOAK_REALM',
    );
  });

  test('defaults', () => {
    const config = readConfig({ VITE_KEYCLOAK_REALM: 'cce' }, SITE);

    expect(config).toEqual({
      keycloakUrl: 'http://localhost:3002/auth',
      keycloakRealm: 'cce',
      keycloakClientId: 'cce-admin-ui',
      apiBaseUrl: '',
    });
  });

  test('uses given values', () => {
    const config = readConfig(
      {
        VITE_KEYCLOAK_URL: ' http://localhost:8180 ',
        VITE_KEYCLOAK_REALM: ' cce ',
        VITE_KEYCLOAK_CLIENT_ID: ' other-client ',
        VITE_API_BASE_URL: ' https://cce.example.org ',
        DEV: true,
      },
      SITE,
    );

    expect(config).toEqual({
      keycloakUrl: 'http://localhost:8180',
      keycloakRealm: 'cce',
      keycloakClientId: 'other-client',
      apiBaseUrl: 'https://cce.example.org',
    });
  });
});
