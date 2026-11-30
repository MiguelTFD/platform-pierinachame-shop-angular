import { Appointment } from './models';

export interface BarMetric {
  label: string;
  value: number;
  percentage: number;
}

export interface ClientSummary {
  name: string;
  phone: string;
  email: string;
  visits: number;
  lastVisit: string;
  nextAppointment: string;
  totalSpent: number;
}

export function normalizeBars(items: { label: string; value: number }[]): BarMetric[] {
  const max = Math.max(1, ...items.map((item) => item.value));
  return items.map((item) => ({ ...item, percentage: (item.value / max) * 100 }));
}

export function groupCounts(
  appointments: Appointment[],
  keySelector: (appointment: Appointment) => string,
  limit?: number,
): BarMetric[] {
  const counts = new Map<string, number>();
  for (const appointment of appointments) {
    const key = keySelector(appointment);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const sorted = [...counts.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
  return normalizeBars(limit ? sorted.slice(0, limit) : sorted);
}

export function groupRevenue(
  appointments: Appointment[],
  keySelector: (appointment: Appointment) => string,
): BarMetric[] {
  const totals = new Map<string, number>();
  for (const appointment of appointments) {
    if (appointment.paymentStatus !== 'PAID') continue;
    const key = keySelector(appointment);
    totals.set(key, (totals.get(key) ?? 0) + appointment.priceAtBooking);
  }
  const sorted = [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
  return normalizeBars(sorted);
}

export function summarizeClients(appointments: Appointment[], today: string): ClientSummary[] {
  const map = new Map<string, ClientSummary>();
  for (const appointment of appointments) {
    const key = appointment.clientPhone || appointment.clientEmail || appointment.clientFullName;
    const summary = map.get(key) ?? {
      name: appointment.clientFullName,
      phone: appointment.clientPhone,
      email: appointment.clientEmail,
      visits: 0,
      lastVisit: '',
      nextAppointment: '',
      totalSpent: 0,
    };

    if (appointment.status === 'COMPLETED') {
      summary.visits += 1;
      if (appointment.paymentStatus === 'PAID') summary.totalSpent += appointment.priceAtBooking;
      if (appointment.slotDate > summary.lastVisit) summary.lastVisit = appointment.slotDate;
    }
    if (
      appointment.slotDate >= today
      && appointment.status !== 'CANCELLED'
      && appointment.status !== 'COMPLETED'
      && appointment.status !== 'NO_SHOW'
      && (!summary.nextAppointment || appointment.slotDate < summary.nextAppointment)
    ) {
      summary.nextAppointment = appointment.slotDate;
    }
    summary.name = appointment.clientFullName;
    map.set(key, summary);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
