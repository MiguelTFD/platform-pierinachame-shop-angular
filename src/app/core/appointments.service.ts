import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { WHATSAPP_NUMBER } from '../data/site.data';
import { apiUrl } from './api.config';
import { formatTimeAMPM, longDate } from './dates';
import { buildPeruWhatsappUrl, buildWhatsappUrl, normalizeTimeHHMM } from './format';
import {
  Appointment,
  CreateAppointmentRequest,
  PageResponse,
  PaymentStatus,
  extractList,
} from './models';
import { StorageService } from './storage.service';

const LAST_BOOKING_CODE_KEY = 'pcLastBookingCode.v1';

export interface AppointmentsQuery {
  date?: string;
  specialistId?: string;
  paymentStatus?: PaymentStatus;
  pageNumber?: number;
  pageSize?: number;
}

@Injectable({ providedIn: 'root' })
export class AppointmentsService {
  private readonly http = inject(HttpClient);
  private readonly storage = inject(StorageService);

  readonly items = signal<Appointment[]>([]);
  readonly pendingRequests = signal<Appointment[]>([]);
  readonly loading = signal(false);
  readonly lastCreated = signal<Appointment | null>(null);

  /* ---------- Client Endpoints ---------- */

  async create(payload: CreateAppointmentRequest, idempotencyKey = generateIdempotencyKey()): Promise<Appointment> {
    const headers = new HttpHeaders({ 'X-Idempotency-Key': idempotencyKey });
    const created = await firstValueFrom(
      this.http.post<Appointment>(apiUrl('/api/v1/appointments'), payload, { headers }),
    );
    this.rememberLast(created);
    return created;
  }

  async loadMyAppointments(pageNumber = 0, pageSize = 60): Promise<Appointment[]> {
    this.loading.set(true);
    try {
      const params = new HttpParams()
        .set('pageNumber', String(pageNumber))
        .set('pageSize', String(pageSize));
      const response = await firstValueFrom(
        this.http.get<Appointment[] | PageResponse<Appointment>>(apiUrl('/api/v1/appointments/my'), { params }),
      );
      return extractList(response);
    } finally {
      this.loading.set(false);
    }
  }

  async cancelMyAppointment(appointmentId: number): Promise<Appointment> {
    return firstValueFrom(
      this.http.patch<Appointment>(apiUrl(`/api/v1/appointments/my/${appointmentId}/cancel`), {}),
    );
  }

  /* ---------- Booking Code Lookup ---------- */

  getByBookingCode(bookingCode: string): Promise<Appointment> {
    return firstValueFrom(
      this.http.get<Appointment>(apiUrl(`/api/v1/appointments/code/${encodeURIComponent(bookingCode)}`)),
    );
  }

  cancelByBookingCode(bookingCode: string): Promise<Appointment> {
    return firstValueFrom(
      this.http.patch<Appointment>(apiUrl(`/api/v1/appointments/code/${encodeURIComponent(bookingCode)}/cancel`), {}),
    );
  }

  /* ---------- Admin Endpoints ---------- */

  async loadRequests(params: { date?: string; pageNumber?: number; pageSize?: number } = {}): Promise<Appointment[]> {
    this.loading.set(true);
    try {
      let query = new HttpParams()
        .set('pageNumber', String(params.pageNumber ?? 0))
        .set('pageSize', String(params.pageSize ?? 60));
      if (params.date) query = query.set('date', params.date);
      const response = await firstValueFrom(
        this.http.get<Appointment[] | PageResponse<Appointment>>(apiUrl('/api/v1/appointments/requests'), { params: query }),
      );
      const list = extractList(response);
      this.pendingRequests.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  async loadAll(params: AppointmentsQuery = {}): Promise<Appointment[]> {
    this.loading.set(true);
    try {
      let query = new HttpParams()
        .set('pageNumber', String(params.pageNumber ?? 0))
        .set('pageSize', String(params.pageSize ?? 60));
      if (params.date) query = query.set('date', params.date);
      if (params.specialistId) query = query.set('specialistId', params.specialistId);
      if (params.paymentStatus) query = query.set('paymentStatus', params.paymentStatus);

      const response = await firstValueFrom(
        this.http.get<Appointment[] | PageResponse<Appointment>>(apiUrl('/api/v1/appointments'), { params: query }),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  async updatePayment(appointmentId: number, paymentStatus: 'PAID' | 'REFUNDED'): Promise<Appointment> {
    const updated = await firstValueFrom(
      this.http.patch<Appointment>(apiUrl(`/api/v1/appointments/${appointmentId}/payment`), { paymentStatus }),
    );
    this.syncUpdatedAppointment(updated);
    return updated;
  }

  /* ---------- Specialist & Staff Endpoints ---------- */

  async loadMySpecialistAppointments(params: { date?: string; pageNumber?: number; pageSize?: number } = {}): Promise<Appointment[]> {
    this.loading.set(true);
    try {
      let query = new HttpParams()
        .set('pageNumber', String(params.pageNumber ?? 0))
        .set('pageSize', String(params.pageSize ?? 60));
      if (params.date) query = query.set('date', params.date);

      const response = await firstValueFrom(
        this.http.get<Appointment[] | PageResponse<Appointment>>(
          apiUrl('/api/v1/appointments/specialist/me'),
          { params: query },
        ),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  async loadSpecialistAppointments(
    specialistId: string,
    params: { date?: string; pageNumber?: number; pageSize?: number } = {},
  ): Promise<Appointment[]> {
    let query = new HttpParams()
      .set('pageNumber', String(params.pageNumber ?? 0))
      .set('pageSize', String(params.pageSize ?? 60));
    if (params.date) query = query.set('date', params.date);

    const response = await firstValueFrom(
      this.http.get<Appointment[] | PageResponse<Appointment>>(
        apiUrl(`/api/v1/appointments/specialist/${specialistId}`),
        { params: query },
      ),
    );
    return extractList(response);
  }

  async cancelAsStaff(appointmentId: number): Promise<Appointment> {
    const updated = await firstValueFrom(
      this.http.patch<Appointment>(apiUrl(`/api/v1/appointments/${appointmentId}/cancel`), {}),
    );
    this.syncUpdatedAppointment(updated);
    return updated;
  }

  async updateStatus(appointmentId: number, status: 'COMPLETED' | 'NO_SHOW'): Promise<Appointment> {
    const updated = await firstValueFrom(
      this.http.patch<Appointment>(apiUrl(`/api/v1/appointments/${appointmentId}/status`), { status }),
    );
    this.syncUpdatedAppointment(updated);
    return updated;
  }

  async fetchDayAppointments(date: string, mine = false): Promise<Appointment[]> {
    const query = new HttpParams().set('date', date).set('pageNumber', '0').set('pageSize', '200');
    const path = mine ? '/api/v1/appointments/specialist/me' : '/api/v1/appointments';
    const response = await firstValueFrom(
      this.http.get<Appointment[] | PageResponse<Appointment>>(apiUrl(path), { params: query }),
    );
    return extractList(response).filter((appointment) => appointment.slotDate === date);
  }

  /* ---------- Confirmation & WhatsApp Helpers ---------- */

  rememberLast(appointment: Appointment): void {
    this.lastCreated.set(appointment);
    this.storage.save(LAST_BOOKING_CODE_KEY, appointment.bookingCode, 'session');
  }

  getLastBookingCode(): string | null {
    return this.storage.read<string>(LAST_BOOKING_CODE_KEY, 'session');
  }

  studioWhatsappUrl(appointment: Appointment): string {
    const time = formatTimeAMPM(normalizeTimeHHMM(appointment.startTime));
    const message = `Hola Pierina Chame Studio 🤎, soy *${appointment.clientFullName}*. Quisiera confirmar mi cita (${appointment.bookingCode}) para *${appointment.serviceName}*`
      + ` el *${longDate(appointment.slotDate)}* a las *${time}*. Mi número es ${appointment.clientPhone}.`;
    return buildWhatsappUrl(WHATSAPP_NUMBER, message);
  }

  clientWhatsappUrl(appointment: Appointment): string {
    const firstName = appointment.clientFullName.split(' ')[0];
    const time = formatTimeAMPM(normalizeTimeHHMM(appointment.startTime));
    const message = `Hola ${firstName} 🤍, te escribimos de Pierina Chame Studio para confirmar tu cita de *${appointment.serviceName}* el *${longDate(appointment.slotDate)}* a las *${time}*.`;
    return buildPeruWhatsappUrl(appointment.clientPhone, message);
  }

  private syncUpdatedAppointment(updated: Appointment): void {
    this.items.update((list) => list.map((item) => (item.id === updated.id ? updated : item)));
    this.pendingRequests.update((list) =>
      updated.status === 'PENDING' && updated.paymentStatus === 'UNPAID'
        ? list.map((item) => (item.id === updated.id ? updated : item))
        : list.filter((item) => item.id !== updated.id));
  }
}

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
