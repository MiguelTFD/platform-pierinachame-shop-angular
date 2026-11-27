import { Appointment } from './models';
import { COMMISSION_RATE } from '../data/users.data';

const PERU_COUNTRY_CODE = '51';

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

export function compareAppointmentsByDateTime(
  a: Pick<Appointment, 'date' | 'time'>,
  b: Pick<Appointment, 'date' | 'time'>,
): number {
  return (a.date + a.time).localeCompare(b.date + b.time);
}
