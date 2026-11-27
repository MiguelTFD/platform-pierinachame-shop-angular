import { TestBed } from '@angular/core/testing';
import { CitasService } from './citas.service';
import { Cita, Profesional } from './models';

const PRO_A: Profesional = {
  id: 'PRO-1',
  nombre: 'Camila Rojas',
  especialidad: 'Manicurista',
  categorias: ['Uñas'],
  foto: '',
  celular: '911111111',
  activo: true,
};

const PRO_B: Profesional = {
  id: 'PRO-2',
  nombre: 'Valeria Paredes',
  especialidad: 'Manicurista',
  categorias: ['Uñas'],
  foto: '',
  celular: '922222222',
  activo: true,
};

function citaBase(overrides: Partial<Omit<Cita, 'id'>> = {}): Omit<Cita, 'id'> {
  return {
    modo: 'Cita para un servicio',
    nombre: 'Sofía Quispe',
    celular: '987654321',
    servicio: 'Gel semipermanente',
    categoria: 'Uñas',
    profesionalId: PRO_A.id,
    fecha: '2026-05-05',
    hora: '10:00',
    duracion: 60,
    precio: 60,
    estado: 'confirmada',
    pago: null,
    origen: 'web',
    ...overrides,
  };
}

describe('CitasService', () => {
  let service: CitasService;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('pcCitas.v1', JSON.stringify([]));
    TestBed.configureTestingModule({});
    service = TestBed.inject(CitasService);
  });

  it('crea citas con ID incremental y recuerda la última', () => {
    const primera = service.crear(citaBase());
    const segunda = service.crear(citaBase({ hora: '11:30' }));

    expect(primera.id).toBe('CIT-0001');
    expect(segunda.id).toBe('CIT-0002');

    service.recordarUltima(segunda.id);
    expect(service.ultima()?.id).toBe('CIT-0002');
  });

  it('detecta solapamientos, horario de cierre e ignora citas canceladas o la propia al editar', () => {
    const creada = service.crear(citaBase({ hora: '10:00', duracion: 60 }));

    expect(service.estaLibre(PRO_A.id, '2026-05-05', '10:30', 60)).toBeFalse();
    expect(service.estaLibre(PRO_A.id, '2026-05-05', '11:00', 60)).toBeTrue();
    expect(service.estaLibre(PRO_A.id, '2026-05-05', '20:30', 60)).toBeFalse(); // pasa 21:00
    expect(service.estaLibre(PRO_A.id, '2026-05-05', '10:00', 60, creada.id)).toBeTrue();

    service.cambiarEstado(creada.id, 'cancelada');
    expect(service.estaLibre(PRO_A.id, '2026-05-05', '10:00', 60)).toBeTrue();
  });

  it('asigna equitativamente a la profesional libre con menos citas del día y de la semana', () => {
    service.crear(citaBase({ profesionalId: PRO_A.id, fecha: '2026-05-05', hora: '09:00' }));

    const elegida = service.asignarJusta([PRO_A, PRO_B], '2026-05-05', '11:00', 60);
    expect(elegida?.id).toBe(PRO_B.id);
  });

  it('marca la cita como atendida y registra el pago al cobrar', () => {
    const creada = service.crear(citaBase({ precio: 95 }));
    service.cobrar(creada.id, 'Yape');

    const actualizada = service.porId(creada.id);
    expect(actualizada?.estado).toBe('atendida');
    expect(actualizada?.pago?.metodo).toBe('Yape');
    expect(actualizada?.pago?.monto).toBe(95);
  });

  it('limpia el pago si una cita atendida cambia a otro estado', () => {
    const creada = service.crear(citaBase({ precio: 95 }));
    service.cobrar(creada.id, 'Yape');
    expect(service.porId(creada.id)?.pago).not.toBeNull();

    service.cambiarEstado(creada.id, 'cancelada');
    expect(service.porId(creada.id)?.estado).toBe('cancelada');
    expect(service.porId(creada.id)?.pago).toBeNull();
  });

  it('ignora datos no-arreglo corruptos en localStorage al iniciar', () => {
    localStorage.setItem('pcCitas.v1', JSON.stringify({ corrupto: true }));
    TestBed.resetTestingModule();
    const fresh = TestBed.inject(CitasService);
    expect(Array.isArray(fresh.lista())).toBeTrue();
    expect(fresh.lista().length).toBeGreaterThan(0);
  });

  it('construye enlaces de WhatsApp para el estudio y para la clienta', () => {
    const creada = service.crear(citaBase({ nombre: 'Sofía Quispe', celular: '987654321' }));

    const linkEstudio = service.enlaceWhatsapp(creada);
    const linkClienta = service.enlaceClienta(creada);

    expect(linkEstudio).toContain('https://wa.me/51929247255?text=');
    expect(decodeURIComponent(linkEstudio)).toContain('Sofía Quispe');
    expect(linkClienta).toContain('https://wa.me/51987654321?text=');
    expect(decodeURIComponent(linkClienta)).toContain('Hola Sofía');
  });
});
