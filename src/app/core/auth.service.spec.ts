import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { authGuard, invitadaGuard } from './auth.guards';
import { AuthService } from './auth.service';
import { Cita } from './models';

describe('AuthService y guards', () => {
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

  it('autentica ignorando mayúsculas/espacios en el correo y persiste según recordar', () => {
    expect(auth.login('admin@pierinachame.com', 'mal', false)).toBeNull();

    const sesion = auth.login('  ADMIN@PIERINACHAME.COM ', 'Admin2026!', true);
    expect(sesion?.rol).toBe('admin');
    expect(auth.isLogged()).toBeTrue();
    expect(auth.esAdmin()).toBeTrue();
    expect(localStorage.getItem('pcSesion.v2')).not.toBeNull();
    expect(sessionStorage.getItem('pcSesion.v2')).toBeNull();
  });

  it('restringe citas visibles según rol y profesional', () => {
    const citaManos = {
      id: 'CIT-1',
      modo: 'Cita para un servicio',
      nombre: 'Ana',
      celular: '999888777',
      servicio: 'Manicure',
      categoria: 'Manos y pies',
      profesionalId: 'PRO-1',
      fecha: '2026-05-05',
      hora: '10:00',
      duracion: 60,
      precio: 60,
      estado: 'pendiente',
      pago: null,
      origen: 'web',
    } as Cita;

    const citaCabello = { ...citaManos, id: 'CIT-2', categoria: 'Cabello', profesionalId: 'PRO-4' };

    auth.login('manicurista@pierinachame.com', 'Manicurista2026!', false);
    expect(auth.esAdmin()).toBeFalse();
    expect(auth.puedeVer(citaManos)).toBeTrue();
    expect(auth.puedeVer(citaCabello)).toBeFalse();

    auth.login('admin@pierinachame.com', 'Admin2026!', false);
    expect(auth.puedeVer(citaCabello)).toBeTrue();
  });

  it('redirige correctamente con authGuard e invitadaGuard', () => {
    const sinSesionPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(sinSesionPanel instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(sinSesionPanel as UrlTree)).toBe('/login');

    const sinSesionLogin = TestBed.runInInjectionContext(() => invitadaGuard({} as never, {} as never));
    expect(sinSesionLogin).toBeTrue();

    auth.login('admin@pierinachame.com', 'Admin2026!', false);

    const conSesionPanel = TestBed.runInInjectionContext(() => authGuard({} as never, {} as never));
    expect(conSesionPanel).toBeTrue();

    const conSesionLogin = TestBed.runInInjectionContext(() => invitadaGuard({} as never, {} as never));
    expect(conSesionLogin instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(conSesionLogin as UrlTree)).toBe('/panel');
  });

  it('sincroniza la sesión activa cuando la usuaria logueada cambia sus datos', () => {
    auth.login('admin@pierinachame.com', 'Admin2026!', true);
    auth.sincronizarSesion('admin@pierinachame.com', {
      email: 'pierina@pierinachame.com',
      nombre: 'Pierina Chame Studio',
      rol: 'admin',
      profesionalId: '',
    });

    expect(auth.sesion()?.email).toBe('pierina@pierinachame.com');
    expect(auth.sesion()?.nombre).toBe('Pierina Chame Studio');
    expect(JSON.parse(localStorage.getItem('pcSesion.v2') ?? '{}').email).toBe('pierina@pierinachame.com');
  });
});
