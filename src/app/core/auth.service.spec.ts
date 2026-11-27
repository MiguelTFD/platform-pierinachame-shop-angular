import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { authGuard, guestGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { Appointment } from './models';

describe('AuthService and guards', () => {
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
  });

  it('authenticates case-insensitively and persists according to remember flag', () => {
    expect(auth.login('admin@pierinachame.com', 'wrong', false)).toBeNull();

    const session = auth.login('  ADMIN@PIERINACHAME.COM ', 'Admin2026!', true);
    expect(session?.role).toBe('admin');
    expect(auth.isLogged()).toBeTrue();
    expect(auth.isAdmin()).toBeTrue();
    expect(localStorage.getItem('pcSession.v3')).not.toBeNull();
    expect(sessionStorage.getItem('pcSession.v3')).toBeNull();
  });

  it('restricts visible appointments by role and professional', () => {
    const handsAppointment: Appointment = {
      id: 'CIT-1',
      mode: 'Cita para un servicio',
      clientName: 'Ana',
      phone: '999888777',
      service: 'Manicure',
      category: 'Manos y pies',
      professionalId: 'PRO-1',
      date: '2026-05-05',
      time: '10:00',
      duration: 60,
      price: 60,
      status: 'pendiente',
      payment: null,
      source: 'web',
    };

    const hairAppointment: Appointment = {
      ...handsAppointment,
      id: 'CIT-2',
      category: 'Cabello',
      professionalId: 'PRO-4',
    };

    auth.login('manicurista@pierinachame.com', 'Manicurista2026!', false);
    expect(auth.isAdmin()).toBeFalse();
    expect(auth.canView(handsAppointment)).toBeTrue();
    expect(auth.canView(hairAppointment)).toBeFalse();

    auth.login('admin@pierinachame.com', 'Admin2026!', false);
    expect(auth.canView(hairAppointment)).toBeTrue();
  });

  it('redirects properly with authGuard and guestGuard', () => {
    const unauthenticatedPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(unauthenticatedPanel instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(unauthenticatedPanel as UrlTree)).toBe('/login');

    const unauthenticatedLogin = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(unauthenticatedLogin).toBeTrue();

    auth.login('admin@pierinachame.com', 'Admin2026!', false);

    const authenticatedPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(authenticatedPanel).toBeTrue();

    const authenticatedLogin = TestBed.runInInjectionContext(() => guestGuard({} as never, {} as never));
    expect(authenticatedLogin instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(authenticatedLogin as UrlTree)).toBe('/panel');
  });

  it('syncs the active session when the signed-in user edits their account', () => {
    auth.login('admin@pierinachame.com', 'Admin2026!', true);
    auth.syncSession('admin@pierinachame.com', {
      email: 'pierina@pierinachame.com',
      name: 'Pierina Chame Studio',
      role: 'admin',
      professionalId: '',
    });

    expect(auth.session()?.email).toBe('pierina@pierinachame.com');
    expect(auth.session()?.name).toBe('Pierina Chame Studio');
    expect(JSON.parse(localStorage.getItem('pcSession.v3') ?? '{}').email).toBe('pierina@pierinachame.com');
  });
});
