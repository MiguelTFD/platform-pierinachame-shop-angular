export interface JwtPayload {
  sub?: string;
  email?: string;
  name?: string;
  preferred_username?: string;
  given_name?: string;
  family_name?: string;
  exp?: number;
  realm_access?: { roles?: string[] };
  resource_access?: Record<string, { roles?: string[] }>;
}

/** Decodes a JWT payload segment (Base64URL) without verifying the signature. */
export function decodeJwtPayload(token: string): JwtPayload | null {
  const parts = token.split('.');
  if (parts.length < 2) return null;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const binary = atob(padded);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    const json = new TextDecoder().decode(bytes);
    return JSON.parse(json) as JwtPayload;
  } catch {
    return null;
  }
}

/** Extracts normalized ROLE_* strings from Keycloak realm and client role claims. */
export function extractKeycloakRoles(payload: JwtPayload | null, clientId: string): string[] {
  if (!payload) return [];
  const raw = [
    ...(payload.realm_access?.roles ?? []),
    ...(payload.resource_access?.[clientId]?.roles ?? []),
  ];
  const normalized = new Set<string>();
  for (const role of raw) {
    const upper = role.toUpperCase();
    normalized.add(upper.startsWith('ROLE_') ? upper : `ROLE_${upper}`);
  }
  return [...normalized];
}
