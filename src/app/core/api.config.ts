import { environment } from '../../environments/environment';

export const API_BASE_URL = environment.apiBaseUrl;
export const WS_URL = environment.wsUrl;
export const KEYCLOAK_URL = environment.keycloakUrl;
export const KEYCLOAK_REALM = environment.keycloakRealm;
export const KEYCLOAK_CLIENT_ID = environment.keycloakClientId;
export const KEYCLOAK_TOKEN_URL =
  `${KEYCLOAK_URL}/realms/${KEYCLOAK_REALM}/protocol/openid-connect/token`;

export function apiUrl(path: string): string {
  const normalized = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalized}`;
}

export function resolveMediaUrl(url: string | null | undefined): string {
  if (!url) return '';
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url;
  return apiUrl(url);
}
