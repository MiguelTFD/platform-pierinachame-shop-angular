import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { KEYCLOAK_TOKEN_URL, apiUrl } from './api.config';
import { AuthTokenService } from './auth-token.service';
import { authGuard, guestGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { AuthService, CLIENT_REFRESH_AGE_MS, STAFF_REFRESH_WINDOW_MS } from './auth.service';

const SESSION_KEY = 'pcApiSession.v1';

function makeToken(payload: object): string {
  const encode = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256' })}.${encode(payload)}.sig`;
}

describe('AuthService, persistent localStorage session, refresh, interceptor, and guards', () => {
  let auth: AuthService;
  let tokenStore: AuthTokenService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
      ],
    });
    auth = TestBed.inject(AuthService);
    tokenStore = TestBed.inject(AuthTokenService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('authenticates staff against Keycloak, stores access + refresh token in localStorage, and syncs profile', async () => {
    const token = makeToken({
      sub: 'uuid-admin-1',
      email: 'pierinacs@pierinachame.studio',
      name: 'Pierina Chame',
      realm_access: { roles: ['ADMIN', 'STAFF'] },
    });

    const loginPromise = auth.loginStaff('pierinacs@pierinachame.studio', 'adminpierinacs369', false);

    const tokenReq = httpMock.expectOne(KEYCLOAK_TOKEN_URL);
    expect(tokenReq.request.method).toBe('POST');
    expect(tokenReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(tokenReq.request.body).toContain('grant_type=password');
    expect(tokenReq.request.body).toContain('client_id=pierinachame-web');
    tokenReq.flush({
      access_token: token,
      refresh_token: 'kc-refresh-1',
      expires_in: 2592000,
      refresh_expires_in: 7776000,
      token_type: 'Bearer',
    });

    await Promise.resolve();
    const syncReq = httpMock.expectOne(apiUrl('/api/v1/profiles/sync'));
    expect(syncReq.request.method).toBe('POST');
    expect(syncReq.request.headers.get('Authorization')).toBe(`Bearer ${token}`);
    syncReq.flush({
      id: 'uuid-admin-1',
      firstName: 'Pierina',
      lastName: 'Chame',
      specialty: 'Directora',
      isActive: true,
    });

    const session = await loginPromise;
    expect(session.kind).toBe('staff');
    expect(session.refreshToken).toBe('kc-refresh-1');
    expect(localStorage.getItem(SESSION_KEY)).toContain('kc-refresh-1');
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(auth.isStaffLogged()).toBeTrue();
    expect(auth.isAdmin()).toBeTrue();
    expect(auth.displayName()).toBe('Pierina Chame');
  });

  it('authenticates clients and always stores their session in localStorage', async () => {
    const loginPromise = auth.loginClient('carla@example.com', 'MiPasswordSeguro123', false);
    const req = httpMock.expectOne(apiUrl('/api/v1/auth/login'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({
      accessToken: 'client-jwt-token',
      tokenType: 'Bearer',
      expiresIn: 2592000,
      client: {
        id: 1,
        firstName: 'Carla',
        lastName: 'Ruiz',
        address: 'Av. Primavera 123',
        phoneNumber: '999888777',
        email: 'carla@example.com',
        isActive: true,
      },
    });

    const session = await loginPromise;
    expect(session.kind).toBe('client');
    expect(localStorage.getItem(SESSION_KEY)).toContain('client-jwt-token');
    expect(sessionStorage.getItem(SESSION_KEY)).toBeNull();
    expect(auth.isClient()).toBeTrue();
    expect(auth.isStaffLogged()).toBeFalse();
    expect(auth.displayName()).toBe('Carla Ruiz');

    // Fresh (< 1 day old) client token should NOT trigger refresh
    const unchanged = await auth.refreshSessionIfNeeded();
    expect(unchanged?.accessToken).toBe('client-jwt-token');
  });

  it('silently refreshes client token via POST /api/v1/auth/refresh when > 1 day old and updates localStorage', async () => {
    const now = Date.now();
    tokenStore.save({
      kind: 'client',
      accessToken: 'old-client-jwt',
      issuedAt: now - CLIENT_REFRESH_AGE_MS - 60_000,
      expiresAt: now + 28 * 24 * 60 * 60 * 1000,
      email: 'carla@example.com',
      name: 'Carla Ruiz',
      roles: ['ROLE_CLIENT'],
      clientId: 1,
    });

    const refreshPromise = auth.refreshSessionIfNeeded();
    const req = httpMock.expectOne(apiUrl('/api/v1/auth/refresh'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Authorization')).toBe('Bearer old-client-jwt');
    req.flush({
      accessToken: 'fresh-client-jwt',
      tokenType: 'Bearer',
      expiresIn: 2592000,
      client: {
        id: 1,
        firstName: 'Carla',
        lastName: 'Ruiz',
        address: 'Av. Primavera 123',
        phoneNumber: '999888777',
        email: 'carla@example.com',
        isActive: true,
      },
    });

    const refreshed = await refreshPromise;
    expect(refreshed?.accessToken).toBe('fresh-client-jwt');
    expect(localStorage.getItem(SESSION_KEY)).toContain('fresh-client-jwt');
  });

  it('silently refreshes Keycloak staff token via grant_type=refresh_token when approaching day 30', async () => {
    const now = Date.now();
    const oldToken = makeToken({ sub: 'uuid-1', realm_access: { roles: ['ADMIN', 'STAFF'] } });
    const newToken = makeToken({ sub: 'uuid-1', name: 'Pierina Chame', realm_access: { roles: ['ADMIN', 'STAFF'] } });

    tokenStore.save({
      kind: 'staff',
      accessToken: oldToken,
      refreshToken: 'kc-refresh-old',
      issuedAt: now - 28 * 24 * 60 * 60 * 1000,
      expiresAt: now + STAFF_REFRESH_WINDOW_MS - 60_000,
      refreshExpiresAt: now + 60 * 24 * 60 * 60 * 1000,
      email: 'pierinacs@pierinachame.studio',
      name: 'Pierina Chame',
      roles: ['ROLE_ADMIN', 'ROLE_STAFF'],
      staffRole: 'admin',
      specialistId: 'uuid-1',
    });

    const refreshPromise = auth.refreshSessionIfNeeded();
    const req = httpMock.expectOne(KEYCLOAK_TOKEN_URL);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toContain('grant_type=refresh_token');
    expect(req.request.body).toContain('refresh_token=kc-refresh-old');
    req.flush({
      access_token: newToken,
      refresh_token: 'kc-refresh-new',
      expires_in: 2592000,
      refresh_expires_in: 7776000,
      token_type: 'Bearer',
    });

    const refreshed = await refreshPromise;
    expect(refreshed?.accessToken).toBe(newToken);
    expect(refreshed?.refreshToken).toBe('kc-refresh-new');
    expect(localStorage.getItem(SESSION_KEY)).toContain('kc-refresh-new');
  });

  it('protects /panel for staff and refreshes an expired staff access token via authGuard when refresh_token is valid', async () => {
    const anonPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(anonPanel instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(anonPanel as UrlTree)).toBe('/login');

    const anonLogin = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(anonLogin).toBeTrue();

    const now = Date.now();
    const expiredToken = makeToken({ sub: 'uuid-1', realm_access: { roles: ['SPECIALIST', 'STAFF'] } });
    const renewedToken = makeToken({ sub: 'uuid-1', realm_access: { roles: ['SPECIALIST', 'STAFF'] } });

    tokenStore.save({
      kind: 'staff',
      accessToken: expiredToken,
      refreshToken: 'kc-refresh-valid',
      issuedAt: now - 31 * 24 * 60 * 60 * 1000,
      expiresAt: now - 60_000, // expired access token
      refreshExpiresAt: now + 30 * 24 * 60 * 60 * 1000, // refresh token still valid
      email: 'ana@pierinachame.studio',
      name: 'Ana Torres',
      roles: ['ROLE_SPECIALIST', 'ROLE_STAFF'],
      staffRole: 'professional',
      specialistId: 'uuid-1',
    });

    const guardResult = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never)) as Promise<boolean | UrlTree>;
    const req = httpMock.expectOne(KEYCLOAK_TOKEN_URL);
    expect(req.request.body).toContain('grant_type=refresh_token');
    req.flush({
      access_token: renewedToken,
      refresh_token: 'kc-refresh-2',
      expires_in: 2592000,
      refresh_expires_in: 7776000,
      token_type: 'Bearer',
    });

    expect(await guardResult).toBeTrue();
    expect(auth.isStaffLogged()).toBeTrue();

    const staffLogin = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(staffLogin instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(staffLogin as UrlTree)).toBe('/panel');
  });
});
