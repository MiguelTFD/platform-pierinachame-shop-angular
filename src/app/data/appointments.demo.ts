import {
  CLOSING_MINUTE, OPENING_MINUTE, SLOT_STEP_MINUTES, addDays, fromISO, fromMinutes, isOpenDay, todayISO,
} from '../core/dates';
import { compareAppointmentsByDateTime } from '../core/format';
import { Appointment, AppointmentStatus, PAYMENT_METHODS } from '../core/models';
import { DEFAULT_PROFESSIONALS, DEFAULT_SERVICES, DEMO_CLIENTS } from './users.data';

const HISTORY_DAYS = -20;
const FUTURE_DAYS = 6;
const DEMO_START_SLOT_COUNT = 20;

export function generateDemoAppointments(): Appointment[] {
  const today = todayISO();
  let seed = fromISO(today).getTime() / 86400000;
  const random = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
  const pick = <T>(list: readonly T[]): T => list[Math.floor(random() * list.length)];

  const appointments: Appointment[] = [];
  let sequence = 0;

  for (let offset = HISTORY_DAYS; offset <= FUTURE_DAYS; offset++) {
    const date = addDays(today, offset);
    if (!isOpenDay(date)) continue;

    for (const professional of DEFAULT_PROFESSIONALS) {
      const options = DEFAULT_SERVICES.filter((service) => professional.categories.includes(service.category));
      const count = offset < 0 ? 1 + Math.floor(random() * 3) : Math.floor(random() * 3);
      const bookedRanges: [number, number][] = [];

      for (let i = 0; i < count; i++) {
        const service = pick(options);
        const start = OPENING_MINUTE + Math.floor(random() * DEMO_START_SLOT_COUNT) * SLOT_STEP_MINUTES;
        const end = start + service.duration;
        if (end > CLOSING_MINUTE || bookedRanges.some(([a, b]) => start < b && a < end)) continue;
        bookedRanges.push([start, end]);

        const client = pick(DEMO_CLIENTS);
        const isPast = offset < 0;
        const status: AppointmentStatus = isPast
          ? (random() < 0.88 ? 'atendida' : 'cancelada')
          : (random() < 0.7 ? 'confirmada' : 'pendiente');

        appointments.push({
          id: 'CIT-' + String(++sequence).padStart(4, '0'),
          mode: 'Cita para un servicio',
          clientName: client.name,
          phone: client.phone,
          service: service.name,
          category: service.category,
          professionalId: professional.id,
          date,
          time: fromMinutes(start),
          duration: service.duration,
          price: service.price,
          status,
          payment: status === 'atendida' ? { method: pick(PAYMENT_METHODS), amount: service.price, date } : null,
          source: random() < 0.6 ? 'web' : 'panel',
        });
      }
    }
  }
  return appointments.sort(compareAppointmentsByDateTime);
}
