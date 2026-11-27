import { groupCounts, groupRevenue, normalizeBars, summarizeClients } from './analytics';
import { Appointment } from './models';

function demoAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'CIT-1',
    mode: 'Cita para un servicio',
    clientName: 'Andrea Molina',
    phone: '951234870',
    service: 'Manicure',
    category: 'Manos y pies',
    professionalId: 'PRO-1',
    date: '2026-05-05',
    time: '10:00',
    duration: 45,
    price: 35,
    status: 'atendida',
    payment: { method: 'Yape', amount: 35, date: '2026-05-05' },
    source: 'web',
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

  it('groups counts and revenue sorted descending', () => {
    const appointments = [
      demoAppointment({ id: '1', service: 'Manicure', category: 'Manos y pies', payment: { method: 'Yape', amount: 35, date: '2026-05-05' } }),
      demoAppointment({ id: '2', service: 'Manicure', category: 'Manos y pies', payment: { method: 'Yape', amount: 35, date: '2026-05-06' } }),
      demoAppointment({ id: '3', service: 'Keratina', category: 'Cabello', payment: { method: 'Efectivo', amount: 220, date: '2026-05-06' } }),
    ];

    const topServices = groupCounts(appointments, (a) => a.service, 1);
    expect(topServices).toEqual([{ label: 'Manicure', value: 2, percentage: 100 }]);

    const byCategory = groupRevenue(appointments, (a) => a.category);
    expect(byCategory[0]).toEqual({ label: 'Cabello', value: 220, percentage: 100 });
    expect(byCategory[1].label).toBe('Manos y pies');
    expect(byCategory[1].value).toBe(70);
  });

  it('summarizes completed visits, last visit, next appointment, and total spent per client', () => {
    const appointments = [
      demoAppointment({ id: '1', clientName: 'Sofía', phone: '951000002', date: '2026-05-12', status: 'confirmada', payment: null }),
      demoAppointment({ id: '2', clientName: 'Andrea', phone: '951000001', date: '2026-05-01', status: 'atendida', payment: { method: 'Yape', amount: 50, date: '2026-05-01' } }),
      demoAppointment({ id: '3', clientName: 'Andrea', phone: '951000001', date: '2026-05-06', status: 'atendida', payment: { method: 'Plin', amount: 70, date: '2026-05-06' } }),
      demoAppointment({ id: '4', clientName: 'Andrea', phone: '951000001', date: '2026-05-15', status: 'pendiente', payment: null }),
    ];

    expect(summarizeClients(appointments, '2026-05-10')).toEqual([
      { name: 'Andrea', phone: '951000001', visits: 2, lastVisit: '2026-05-06', nextAppointment: '2026-05-15', totalSpent: 120 },
      { name: 'Sofía', phone: '951000002', visits: 0, lastVisit: '', nextAppointment: '2026-05-12', totalSpent: 0 },
    ]);
  });
});
