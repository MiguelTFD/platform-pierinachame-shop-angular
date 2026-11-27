import { TestBed } from '@angular/core/testing';
import { AppointmentsService } from './appointments.service';
import { Appointment, Professional } from './models';

const PRO_A: Professional = {
  id: 'PRO-1',
  name: 'Camila Rojas',
  specialty: 'Manicurista',
  categories: ['Manos y pies'],
  photo: '',
  phone: '911111111',
  active: true,
};

const PRO_B: Professional = {
  id: 'PRO-2',
  name: 'Valeria Paredes',
  specialty: 'Manicurista',
  categories: ['Manos y pies'],
  photo: '',
  phone: '922222222',
  active: true,
};

function baseAppointment(overrides: Partial<Omit<Appointment, 'id'>> = {}): Omit<Appointment, 'id'> {
  return {
    mode: 'Cita para un servicio',
    clientName: 'Sofía Quispe',
    phone: '987654321',
    service: 'Manicure',
    category: 'Manos y pies',
    professionalId: PRO_A.id,
    date: '2026-05-05',
    time: '10:00',
    duration: 60,
    price: 60,
    status: 'confirmada',
    payment: null,
    source: 'web',
    ...overrides,
  };
}

describe('AppointmentsService', () => {
  let service: AppointmentsService;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('pcAppointments.v2', JSON.stringify([]));
    TestBed.configureTestingModule({});
    service = TestBed.inject(AppointmentsService);
  });

  it('creates appointments with incremental IDs and remembers the last one', () => {
    const first = service.create(baseAppointment());
    const second = service.create(baseAppointment({ time: '11:30' }));

    expect(first.id).toBe('CIT-0001');
    expect(second.id).toBe('CIT-0002');

    service.rememberLast(second.id);
    expect(service.getLast()?.id).toBe('CIT-0002');
  });

  it('detects overlaps, respects closing time, and ignores canceled or self appointments', () => {
    const created = service.create(baseAppointment({ time: '10:00', duration: 60 }));

    expect(service.isAvailable(PRO_A.id, '2026-05-05', '10:30', 60)).toBeFalse();
    expect(service.isAvailable(PRO_A.id, '2026-05-05', '11:00', 60)).toBeTrue();
    expect(service.isAvailable(PRO_A.id, '2026-05-05', '20:30', 60)).toBeFalse();
    expect(service.isAvailable(PRO_A.id, '2026-05-05', '10:00', 60, created.id)).toBeTrue();

    service.changeStatus(created.id, 'cancelada');
    expect(service.isAvailable(PRO_A.id, '2026-05-05', '10:00', 60)).toBeTrue();
  });

  it('assigns fairly to the available professional with fewer daily and weekly appointments', () => {
    service.create(baseAppointment({ professionalId: PRO_A.id, date: '2026-05-05', time: '09:00' }));

    const chosen = service.assignFairly([PRO_A, PRO_B], '2026-05-05', '11:00', 60);
    expect(chosen?.id).toBe(PRO_B.id);
  });

  it('marks appointment as attended and records payment when charged', () => {
    const created = service.create(baseAppointment({ price: 95 }));
    service.charge(created.id, 'Yape');

    const updated = service.getById(created.id);
    expect(updated?.status).toBe('atendida');
    expect(updated?.payment?.method).toBe('Yape');
    expect(updated?.payment?.amount).toBe(95);
  });

  it('clears payment when an attended appointment changes to another status', () => {
    const created = service.create(baseAppointment({ price: 95 }));
    service.charge(created.id, 'Yape');
    expect(service.getById(created.id)?.payment).not.toBeNull();

    service.changeStatus(created.id, 'cancelada');
    expect(service.getById(created.id)?.status).toBe('cancelada');
    expect(service.getById(created.id)?.payment).toBeNull();
  });

  it('ignores corrupt non-array payloads in localStorage on init', () => {
    localStorage.setItem('pcAppointments.v2', JSON.stringify({ corrupt: true }));
    TestBed.resetTestingModule();
    const fresh = TestBed.inject(AppointmentsService);
    expect(Array.isArray(fresh.items())).toBeTrue();
    expect(fresh.items().length).toBeGreaterThan(0);
  });

  it('builds WhatsApp URLs for the studio and for the client', () => {
    const created = service.create(baseAppointment({ clientName: 'Sofía Quispe', phone: '987654321' }));

    const studioUrl = service.studioWhatsappUrl(created);
    const clientUrl = service.clientWhatsappUrl(created);

    expect(studioUrl).toContain('https://wa.me/51929247255?text=');
    expect(decodeURIComponent(studioUrl)).toContain('Sofía Quispe');
    expect(clientUrl).toContain('https://wa.me/51987654321?text=');
    expect(decodeURIComponent(clientUrl)).toContain('Hola Sofía');
  });
});
