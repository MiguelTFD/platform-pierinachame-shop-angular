import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { KEYCLOAK_TOKEN_URL, apiUrl } from './api.config';
import { authGuard, guestGuard } from './auth.guards';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

function makeToken(payload: object): string {
  const encode = (obj: object) =>
    btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'RS256' })}.${encode(payload)}.sig`;
}

describe('AuthService, interceptor, and guards', () => {
  let auth: AuthService;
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
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('authenticates staff against Keycloak, attaches Bearer token, and syncs profile', async () => {
    const token = makeToken({
      sub: 'uuid-admin-1',
      email: 'pierinacs@pierinachame.studio',
      name: 'Pierina Chame',
      realm_access: { roles: ['ADMIN', 'STAFF'] },
    });

    const loginPromise = auth.loginStaff('pierinacs@pierinachame.studio', 'adminpierinacs369', true);

    const tokenReq = httpMock.expectOne(KEYCLOAK_TOKEN_URL);
    expect(tokenReq.request.method).toBe('POST');
    expect(tokenReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(tokenReq.request.body).toContain('grant_type=password');
    expect(tokenReq.request.body).toContain('client_id=pierinachame-web');
    tokenReq.flush({ access_token: token, expires_in: 3600, token_type: 'Bearer' });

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
    expect(auth.isStaffLogged()).toBeTrue();
    expect(auth.isAdmin()).toBeTrue();
    expect(auth.displayName()).toBe('Pierina Chame');
  });

  it('authenticates and registers clients via /api/v1/auth endpoints', async () => {
    const loginPromise = auth.loginClient('carla@example.com', 'MiPasswordSeguro123', false);
    const req = httpMock.expectOne(apiUrl('/api/v1/auth/login'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush({
      accessToken: 'client-jwt-token',
      tokenType: 'Bearer',
      expiresIn: 86400,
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
    expect(auth.isClient()).toBeTrue();
    expect(auth.isStaffLogged()).toBeFalse();
    expect(auth.displayName()).toBe('Carla Ruiz');
  });

  it('protects /panel for staff only and redirects appropriately', async () => {
    const anonPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(anonPanel instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(anonPanel as UrlTree)).toBe('/login');

    const anonLogin = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(anonLogin).toBeTrue();

    const token = makeToken({ sub: 'uuid-1', realm_access: { roles: ['SPECIALIST', 'STAFF'] } });
    const loginPromise = auth.loginStaff('ana@pierinachame.studio', 'secret', false);
    httpMock.expectOne(KEYCLOAK_TOKEN_URL).flush({ access_token: token, expires_in: 3600, token_type: 'Bearer' });
    await Promise.resolve();
    httpMock.expectOne(apiUrl('/api/v1/profiles/sync')).flush({
      id: 'uuid-1', firstName: 'Ana', lastName: 'Torres', specialty: 'Manicurista', isActive: true,
    });
    await loginPromise;

    const staffPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(staffPanel).toBeTrue();

    const staffLogin = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(staffLogin instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(staffLogin as UrlTree)).toBe('/panel');
  });
});
