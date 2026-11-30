import { groupCounts, groupRevenue, normalizeBars, summarizeClients } from './analytics';
import { Appointment } from './models';

function demoAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 1,
    bookingCode: 'code-1',
    status: 'COMPLETED',
    paymentStatus: 'PAID',
    paidAt: '2026-05-05T11:00:00Z',
    priceAtBooking: 35,
    notes: null,
    createdAt: '2026-05-01T10:00:00Z',
    clientId: 1,
    clientFullName: 'Andrea Molina',
    clientAddress: 'Satipo',
    clientEmail: 'andrea@example.com',
    clientPhone: '951234870',
    specialistId: 'pro-1',
    specialistName: 'Rosa Medina',
    specialistSpecialty: 'Manicurista',
    serviceId: 1,
    serviceName: 'Manicure',
    serviceDurationMinutes: 45,
    timeSlotId: 10,
    slotDate: '2026-05-05',
    startTime: '10:00:00',
    endTime: '10:45:00',
    ...overrides,
  };
}

describe('analytics', () => {
  it('normalizes bar metrics relative to max without dividing by zero', () => {
    expect(normalizeBars([{ label: 'A', value: 0 }])).toEqual([
      { label: 'A', value: 0, percentage: 0 },
    ]);
    expect(normalizeBars([
      { label: 'A', value: 100 },
      { label: 'B', value: 50 },
    ])).toEqual([
      { label: 'A', value: 100, percentage: 100 },
      { label: 'B', value: 50, percentage: 50 },
    ]);
  });

  it('groups counts and PAID revenue sorted descending', () => {
    const appointments = [
      demoAppointment({ id: 1, serviceName: 'Manicure', specialistSpecialty: 'Manicurista', priceAtBooking: 35, paymentStatus: 'PAID' }),
      demoAppointment({ id: 2, serviceName: 'Manicure', specialistSpecialty: 'Manicurista', priceAtBooking: 35, paymentStatus: 'PAID' }),
      demoAppointment({ id: 3, serviceName: 'Keratina', specialistSpecialty: 'Estilista', priceAtBooking: 220, paymentStatus: 'PAID' }),
      demoAppointment({ id: 4, serviceName: 'Keratina', specialistSpecialty: 'Estilista', priceAtBooking: 500, paymentStatus: 'UNPAID' }),
    ];

    const topServices = groupCounts(appointments.slice(0, 3), (a) => a.serviceName, 1);
    expect(topServices).toEqual([{ label: 'Manicure', value: 2, percentage: 100 }]);

    const bySpecialty = groupRevenue(appointments, (a) => a.specialistSpecialty);
    expect(bySpecialty[0]).toEqual({ label: 'Estilista', value: 220, percentage: 100 });
    expect(bySpecialty[1].label).toBe('Manicurista');
    expect(bySpecialty[1].value).toBe(70);
  });

  it('summarizes completed visits, last visit, next appointment, and paid spend per client', () => {
    const appointments = [
      demoAppointment({ id: 1, clientFullName: 'Sofía', clientEmail: 'sofia@example.com', clientPhone: '951000002', slotDate: '2026-05-12', status: 'CONFIRMED', paymentStatus: 'PAID', priceAtBooking: 60 }),
      demoAppointment({ id: 2, clientFullName: 'Andrea', clientEmail: 'andrea@example.com', clientPhone: '951000001', slotDate: '2026-05-01', status: 'COMPLETED', paymentStatus: 'PAID', priceAtBooking: 50 }),
      demoAppointment({ id: 3, clientFullName: 'Andrea', clientEmail: 'andrea@example.com', clientPhone: '951000001', slotDate: '2026-05-06', status: 'COMPLETED', paymentStatus: 'PAID', priceAtBooking: 70 }),
      demoAppointment({ id: 4, clientFullName: 'Andrea', clientEmail: 'andrea@example.com', clientPhone: '951000001', slotDate: '2026-05-15', status: 'PENDING', paymentStatus: 'UNPAID', priceAtBooking: 90 }),
    ];

    expect(summarizeClients(appointments, '2026-05-10')).toEqual([
      { name: 'Andrea', phone: '951000001', email: 'andrea@example.com', visits: 2, lastVisit: '2026-05-06', nextAppointment: '2026-05-15', totalSpent: 120 },
      { name: 'Sofía', phone: '951000002', email: 'sofia@example.com', visits: 0, lastVisit: '', nextAppointment: '2026-05-12', totalSpent: 0 },
    ]);
  });
});
