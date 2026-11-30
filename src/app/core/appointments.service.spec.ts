import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from './api.config';
import { AppointmentsService } from './appointments.service';
import { Appointment } from './models';

const SAMPLE_APPOINTMENT: Appointment = {
  id: 77,
  bookingCode: 'b2f1c9a0-1234',
  status: 'PENDING',
  paymentStatus: 'UNPAID',
  paidAt: null,
  priceAtBooking: 80,
  notes: 'Sin acetona',
  createdAt: '2026-11-27T17:15:00Z',
  clientId: 1,
  clientFullName: 'Carla Ruiz',
  clientAddress: 'Av. Primavera 123',
  clientEmail: 'carla@example.com',
  clientPhone: '999888777',
  specialistId: 'a1b2c3d4-0000-4000-8000-000000000001',
  specialistName: 'Ana Torres',
  specialistSpecialty: 'Manicurista',
  serviceId: 1,
  serviceName: 'Manicure Gel',
  serviceDurationMinutes: 60,
  timeSlotId: 42,
  slotDate: '2026-12-10',
  startTime: '14:00:00',
  endTime: '15:00:00',
};

describe('AppointmentsService', () => {
  let service: AppointmentsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AppointmentsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('creates an appointment with X-Idempotency-Key and remembers booking code', async () => {
    const promise = service.create({ serviceId: 1, timeSlotId: 42, notes: 'Sin acetona' }, 'idem-123');
    const req = httpMock.expectOne(apiUrl('/api/v1/appointments'));
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('X-Idempotency-Key')).toBe('idem-123');
    expect(req.request.body).toEqual({ serviceId: 1, timeSlotId: 42, notes: 'Sin acetona' });
    req.flush(SAMPLE_APPOINTMENT);

    const created = await promise;
    expect(created.id).toBe(77);
    expect(service.lastCreated()?.bookingCode).toBe('b2f1c9a0-1234');
    expect(service.getLastBookingCode()).toBe('b2f1c9a0-1234');
  });

  it('loads pending requests and removes them from pendingRequests once approved as PAID', async () => {
    const loadPromise = service.loadRequests();
    httpMock.expectOne((r) => r.url === apiUrl('/api/v1/appointments/requests')).flush({
      content: [SAMPLE_APPOINTMENT],
    });
    await loadPromise;
    expect(service.pendingRequests().length).toBe(1);

    const payPromise = service.updatePayment(77, 'PAID');
    const payReq = httpMock.expectOne(apiUrl('/api/v1/appointments/77/payment'));
    expect(payReq.request.method).toBe('PATCH');
    expect(payReq.request.body).toEqual({ paymentStatus: 'PAID' });
    payReq.flush({
      ...SAMPLE_APPOINTMENT,
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
      paidAt: '2026-11-27T18:00:00Z',
    });

    const updated = await payPromise;
    expect(updated.status).toBe('CONFIRMED');
    expect(updated.paymentStatus).toBe('PAID');
    expect(service.pendingRequests().length).toBe(0);
  });

  it('builds studio and client WhatsApp URLs from AppointmentDetail', () => {
    const studioUrl = service.studioWhatsappUrl(SAMPLE_APPOINTMENT);
    const clientUrl = service.clientWhatsappUrl(SAMPLE_APPOINTMENT);

    expect(studioUrl).toContain('https://wa.me/51929247255?text=');
    expect(decodeURIComponent(studioUrl)).toContain('Carla Ruiz');
    expect(decodeURIComponent(studioUrl)).toContain('b2f1c9a0-1234');
    expect(clientUrl).toContain('https://wa.me/51999888777?text=');
    expect(decodeURIComponent(clientUrl)).toContain('Hola Carla');
  });
});
