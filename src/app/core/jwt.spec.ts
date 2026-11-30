import { decodeJwtPayload, extractKeycloakRoles } from './jwt';

function fakeJwt(payload: object): string {
  const encode = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

describe('jwt', () => {
  it('decodes Base64URL JWT payloads and extracts normalized Keycloak roles', () => {
    const token = fakeJwt({
      sub: 'a1b2c3d4-0000-4000-8000-000000000001',
      email: 'pierinacs@pierinachame.studio',
      name: 'Pierina Chame',
      realm_access: { roles: ['ADMIN', 'STAFF'] },
      resource_access: { 'pierinachame-web': { roles: ['ROLE_SPECIALIST'] } },
    });

    const payload = decodeJwtPayload(token);
    expect(payload?.sub).toBe('a1b2c3d4-0000-4000-8000-000000000001');
    expect(payload?.email).toBe('pierinacs@pierinachame.studio');

    const roles = extractKeycloakRoles(payload, 'pierinachame-web');
    expect(roles).toContain('ROLE_ADMIN');
    expect(roles).toContain('ROLE_STAFF');
    expect(roles).toContain('ROLE_SPECIALIST');
  });

  it('returns null for malformed tokens', () => {
    expect(decodeJwtPayload('not-a-jwt')).toBeNull();
  });
});
