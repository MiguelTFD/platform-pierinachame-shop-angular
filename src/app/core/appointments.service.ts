import { Injectable } from '@angular/core';
import { Collection } from './collection';
import { CLOSING_MINUTE, addDays, formatTimeAMPM, longDate, toMinutes, todayISO } from './dates';
import { buildPeruWhatsappUrl, buildWhatsappUrl } from './format';
import { Appointment, AppointmentStatus, PaymentMethod, Professional } from './models';
import { generateDemoAppointments } from '../data/appointments.demo';
import { WHATSAPP_NUMBER } from '../data/site.data';

@Injectable({ providedIn: 'root' })
export class AppointmentsService extends Collection<Appointment> {
  private readonly LAST_APPOINTMENT_KEY = 'pcLastAppointment';
  private listeners: ((added: Appointment[]) => void)[] = [];

  constructor() {
    super();
    this.init('pcAppointments.v2', generateDemoAppointments);
  }

  private nextId(): string {
    return this.nextCode('CIT', 4);
  }

  /** Checks whether a professional is available from `time` through `time + duration` on `date`. */
  isAvailable(professionalId: string, date: string, time: string, duration: number, ignoreId = ''): boolean {
    const start = toMinutes(time);
    const end = start + duration;
    if (end > CLOSING_MINUTE) return false;
    return !this.items().some((appointment) =>
      appointment.id !== ignoreId
      && appointment.professionalId === professionalId
      && appointment.date === date
      && appointment.status !== 'cancelada'
      && start < toMinutes(appointment.time) + appointment.duration
      && toMinutes(appointment.time) < end,
    );
  }

  /** Checks whether at least one candidate professional is available at that slot. */
  hasAvailable(candidates: Professional[], date: string, time: string, duration: number): boolean {
    return candidates.some((professional) => this.isAvailable(professional.id, date, time, duration));
  }

  /** Picks the available professional with the lowest workload for the day and week. */
  assignFairly(candidates: Professional[], date: string, time: string, duration: number): Professional | undefined {
    const available = candidates.filter((professional) => this.isAvailable(professional.id, date, time, duration));
    if (available.length <= 1) return available[0];

    const weekEnd = addDays(date, 6);
    const dailyCounts = new Map<string, number>();
    const weeklyCounts = new Map<string, number>();

    for (const appointment of this.items()) {
      if (appointment.status === 'cancelada') continue;
      if (appointment.date === date) {
        dailyCounts.set(appointment.professionalId, (dailyCounts.get(appointment.professionalId) ?? 0) + 1);
      }
      if (appointment.date >= date && appointment.date <= weekEnd) {
        weeklyCounts.set(appointment.professionalId, (weeklyCounts.get(appointment.professionalId) ?? 0) + 1);
      }
    }

    return [...available].sort((a, b) =>
      (dailyCounts.get(a.id) ?? 0) - (dailyCounts.get(b.id) ?? 0)
      || (weeklyCounts.get(a.id) ?? 0) - (weeklyCounts.get(b.id) ?? 0),
    )[0];
  }

  onAppointmentsAdded(listener: (added: Appointment[]) => void): () => void {
    this.listeners.push(listener);
    return () => (this.listeners = this.listeners.filter((item) => item !== listener));
  }

  protected override onSync(previous: Appointment[], updated: Appointment[]): void {
    const existingIds = new Set(previous.map((appointment) => appointment.id));
    const added = updated.filter((appointment) => !existingIds.has(appointment.id));
    if (added.length) this.listeners.forEach((listener) => listener(added));
  }

  /* ---------- Actions ---------- */

  create(data: Omit<Appointment, 'id'>): Appointment {
    const appointment: Appointment = { id: this.nextId(), ...data };
    this.add(appointment);
    return appointment;
  }

  override update(id: string, changes: Partial<Appointment>): void {
    const normalized: Partial<Appointment> =
      changes.status && changes.status !== 'atendida' && changes.payment === undefined
        ? { ...changes, payment: null }
        : changes;
    super.update(id, normalized);
  }

  /** Stores the last booked appointment ID for display on the confirmation page. */
  rememberLast(id: string): void {
    this.storage.save(this.LAST_APPOINTMENT_KEY, id);
  }

  getLast(): Appointment | undefined {
    const id = this.storage.read<string>(this.LAST_APPOINTMENT_KEY);
    return id ? this.getById(id) : undefined;
  }

  changeStatus(id: string, status: AppointmentStatus): void {
    this.update(id, { status });
  }

  charge(id: string, method: PaymentMethod): void {
    const appointment = this.getById(id);
    if (appointment) {
      this.update(id, {
        status: 'atendida',
        payment: { method, amount: appointment.price, date: todayISO() },
      });
    }
  }

  studioWhatsappUrl(appointment: Appointment): string {
    const message = `Hola Pierina Chame Studio 🤎, soy *${appointment.clientName}*. Quisiera confirmar mi *${appointment.mode}* para *${appointment.service}*`
      + ` el *${longDate(appointment.date)}* a las *${formatTimeAMPM(appointment.time)}*. Mi número es ${appointment.phone}.`;
    return buildWhatsappUrl(WHATSAPP_NUMBER, message);
  }

  clientWhatsappUrl(appointment: Appointment): string {
    const firstName = appointment.clientName.split(' ')[0];
    const message = `Hola ${firstName} 🤍, te escribimos de Pierina Chame Studio para confirmar tu cita de *${appointment.service}* el *${longDate(appointment.date)}* a las *${formatTimeAMPM(appointment.time)}*.`;
    return buildPeruWhatsappUrl(appointment.phone, message);
  }
}
