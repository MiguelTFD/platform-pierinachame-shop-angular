import { Appointment } from './models';

export interface BarMetric {
  label: string;
  value: number;
  percentage: number;
}

export interface ClientSummary {
  name: string;
  phone: string;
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
    if (!appointment.payment) continue;
    const key = keySelector(appointment);
    totals.set(key, (totals.get(key) ?? 0) + appointment.payment.amount);
  }
  const sorted = [...totals.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);
  return normalizeBars(sorted);
}

export function summarizeClients(appointments: Appointment[], today: string): ClientSummary[] {
  const map = new Map<string, ClientSummary>();
  for (const appointment of appointments) {
    const key = appointment.phone || appointment.clientName;
    const summary = map.get(key) ?? {
      name: appointment.clientName,
      phone: appointment.phone,
      visits: 0,
      lastVisit: '',
      nextAppointment: '',
      totalSpent: 0,
    };

    if (appointment.status === 'atendida') {
      summary.visits += 1;
      summary.totalSpent += appointment.payment?.amount ?? 0;
      if (appointment.date > summary.lastVisit) summary.lastVisit = appointment.date;
    }
    if (
      appointment.date >= today
      && appointment.status !== 'cancelada'
      && appointment.status !== 'atendida'
      && (!summary.nextAppointment || appointment.date < summary.nextAppointment)
    ) {
      summary.nextAppointment = appointment.date;
    }
    summary.name = appointment.clientName;
    map.set(key, summary);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}
