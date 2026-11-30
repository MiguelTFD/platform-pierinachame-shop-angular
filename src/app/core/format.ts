import { Appointment, AppointmentStatus, PaymentStatus } from './models';
import { COMMISSION_RATE } from '../data/users.data';

const PERU_COUNTRY_CODE = '51';

const STATUS_LABELS: Record<AppointmentStatus, string> = {
  PENDING: 'Pendiente',
  CONFIRMED: 'Confirmada',
  COMPLETED: 'Atendida',
  CANCELLED: 'Cancelada',
  NO_SHOW: 'No asistió',
};

const STATUS_CSS_CLASSES: Record<AppointmentStatus, string> = {
  PENDING: 'estado-pendiente',
  CONFIRMED: 'estado-confirmada',
  COMPLETED: 'estado-atendida',
  CANCELLED: 'estado-cancelada',
  NO_SHOW: 'estado-cancelada',
};

const PAYMENT_LABELS: Record<PaymentStatus, string> = {
  UNPAID: 'Sin pagar',
  PAID: 'Pagado',
  REFUNDED: 'Reembolsado',
};

export function getInitials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
}

export function formatCurrency(amount: number): string {
  return 'S/ ' + amount.toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function calculateCommission(price: number, rate = COMMISSION_RATE): number {
  return Math.round(price * rate * 100) / 100;
}

export function buildWhatsappUrl(phoneNumber: string, message?: string): string {
  const base = `https://wa.me/${phoneNumber}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function buildPeruWhatsappUrl(localPhone: string, message?: string): string {
  return buildWhatsappUrl(`${PERU_COUNTRY_CODE}${localPhone}`, message);
}

/** Normalizes HH:MM:SS from Spring LocalTime to HH:MM. */
export function normalizeTimeHHMM(time: string | null | undefined): string {
  if (!time) return '';
  return time.slice(0, 5);
}

export function appointmentStatusLabel(status: AppointmentStatus): string {
  return STATUS_LABELS[status] ?? status;
}

export function appointmentStatusCssClass(status: AppointmentStatus): string {
  return STATUS_CSS_CLASSES[status] ?? 'estado-pendiente';
}

export function paymentStatusLabel(status: PaymentStatus): string {
  return PAYMENT_LABELS[status] ?? status;
}

export function compareAppointmentsByDateTime(
  a: Pick<Appointment, 'slotDate' | 'startTime'>,
  b: Pick<Appointment, 'slotDate' | 'startTime'>,
): number {
  return (a.slotDate + normalizeTimeHHMM(a.startTime)).localeCompare(b.slotDate + normalizeTimeHHMM(b.startTime));
}
