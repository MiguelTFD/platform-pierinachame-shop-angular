import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { AppointmentsService } from '../../../core/appointments.service';
import { formatTimeAMPM, shortDate } from '../../../core/dates';
import {
  appointmentStatusCssClass, appointmentStatusLabel, compareAppointmentsByDateTime,
  formatCurrency, normalizeTimeHHMM, paymentStatusLabel,
} from '../../../core/format';
import {
  Appointment, PAYMENT_STATUSES, PaymentStatus, isPaymentStatus, specialistFullName,
} from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Admin appointments directory with API filters, payment approval, status completion, and cancellation. */
@Component({
  standalone: true,
  selector: 'app-appointments-view',
  imports: [AvatarComponent],
  template: `
    <div class="bar">
      <div class="filtros">
        <input class="campo" type="search" placeholder="Buscar clienta, código o servicio" [value]="searchQuery()" (input)="searchQuery.set(readValue($event))">
        <input class="campo" type="date" [value]="dateFilter()" (change)="onDateChange($event)" aria-label="Filtrar por fecha">
        <select class="campo" [value]="paymentFilter()" (change)="onPaymentFilterChange($event)" aria-label="Estado de pago">
          <option value="">Todos los pagos</option>
          @for (status of paymentStatuses; track status) { <option [value]="status">{{ paymentLabel(status) }}</option> }
        </select>
        <select class="campo" [value]="specialistFilter()" (change)="onSpecialistChange($event)" aria-label="Especialista">
          <option value="">Todas las especialistas</option>
          @for (pro of professionals.items(); track pro.id) { <option [value]="pro.id">{{ fullName(pro) }}</option> }
        </select>
      </div>
      <button class="btn-sm btn-ghost" type="button" (click)="clearFilters()">Limpiar filtros</button>
    </div>

    <form class="bar" (submit)="lookupByCode($event, codeInput)">
      <div class="filtros">
        <input class="campo" #codeInput placeholder="Buscar por código de reserva (UUID)" aria-label="Código de reserva">
        <button class="btn-sm btn-ghost" type="submit">Consultar código</button>
      </div>
      @if (codeResult(); as found) {
        <div class="filtros">
          <span class="mini"><b>{{ found.bookingCode }}</b> · {{ found.clientFullName }} · {{ found.serviceName }} ({{ statusLabel(found.status) }})</span>
          @if (found.status === 'PENDING' || found.status === 'CONFIRMED') {
            <button class="btn-sm btn-ghost" type="button" (click)="cancelByCode(found)">Cancelar por código</button>
          }
          <button class="icon-btn" type="button" aria-label="Cerrar resultado" (click)="codeResult.set(null)">
            <i class="fa-solid fa-xmark"></i>
          </button>
        </div>
      }
    </form>

    <p class="mini">{{ filteredAppointments().length }} citas</p>
    @if (filteredAppointments().length) {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead>
            <tr><th>Día y hora</th><th>Clienta</th><th>Servicio</th><th>Especialista</th><th>Pago / Estado</th><th><span class="sr">Acciones</span></th></tr>
          </thead>
          <tbody>
            @for (appointment of filteredAppointments(); track appointment.id) {
              <tr>
                <td data-label="Día y hora"><b>{{ shortDate(appointment.slotDate) }}</b><br><span class="mini">{{ formatTime(appointment.startTime) }}</span></td>
                <td data-label="Clienta">{{ appointment.clientFullName }}<br><span class="mini">{{ appointment.clientPhone }}</span></td>
                <td data-label="Servicio">{{ appointment.serviceName }}<br><span class="mini">{{ appointment.serviceDurationMinutes }} min · {{ formatCurrency(appointment.priceAtBooking) }}</span></td>
                <td data-label="Especialista">
                  <span class="fila-avatar">
                    <app-avatar [name]="appointment.specialistName" [photo]="specialistPhoto(appointment.specialistId)" [size]="28" />{{ appointment.specialistName }}
                  </span>
                </td>
                <td data-label="Pago / Estado">
                  <span [class]="'estado ' + statusCssClass(appointment.status)">{{ statusLabel(appointment.status) }}</span>
                  <br><span class="mini">{{ paymentLabel(appointment.paymentStatus) }}</span>
                </td>
                <td class="acc">
                  @if (appointment.paymentStatus === 'UNPAID' && appointment.status === 'PENDING') {
                    <button class="btn-sm" type="button" (click)="approvePayment(appointment)">Aprobar pago</button>
                  }
                  @if (appointment.paymentStatus === 'PAID' && appointment.status === 'CONFIRMED') {
                    <button class="btn-sm" type="button" (click)="markStatus(appointment, 'COMPLETED')">Atendida</button>
                    <button class="btn-sm btn-ghost" type="button" (click)="markStatus(appointment, 'NO_SHOW')">No asistió</button>
                  }
                  <a class="icon-btn" [href]="appointments.clientWhatsappUrl(appointment)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp a ' + appointment.clientFullName">
                    <i class="fa-brands fa-whatsapp"></i>
                  </a>
                  @if (appointment.status === 'PENDING' || appointment.status === 'CONFIRMED') {
                    <button class="icon-btn" type="button" [attr.aria-label]="'Cancelar cita de ' + appointment.clientFullName" (click)="cancel(appointment)">
                      <i class="fa-solid fa-ban"></i>
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty"><i class="fa-regular fa-calendar"></i><h2>Sin citas</h2><p>No hay citas con esos filtros.</p></div>
    }
  `
})
export class AppointmentsViewComponent {
  protected readonly appointments = inject(AppointmentsService);
  protected readonly professionals = inject(ProfessionalsService);
  private readonly notifications = inject(NotificationsService);

  protected readonly paymentStatuses = PAYMENT_STATUSES;
  protected readonly fullName = specialistFullName;
  protected readonly shortDate = shortDate;
  protected readonly formatTime = (time: string) => formatTimeAMPM(normalizeTimeHHMM(time));
  protected readonly formatCurrency = formatCurrency;
  protected readonly statusLabel = appointmentStatusLabel;
  protected readonly statusCssClass = appointmentStatusCssClass;
  protected readonly paymentLabel = paymentStatusLabel;
  protected readonly readValue = readEventValue;

  protected readonly searchQuery = signal('');
  protected readonly dateFilter = signal('');
  protected readonly paymentFilter = signal<PaymentStatus | ''>('');
  protected readonly specialistFilter = signal('');
  protected readonly codeResult = signal<Appointment | null>(null);

  protected readonly filteredAppointments = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return [...this.appointments.items()]
      .filter((item) =>
        !query
        || item.clientFullName.toLowerCase().includes(query)
        || item.serviceName.toLowerCase().includes(query)
        || item.bookingCode.toLowerCase().includes(query)
        || item.clientPhone.includes(query))
      .sort((a, b) => compareAppointmentsByDateTime(b, a));
  });

  constructor() {
    afterNextRender(() => void this.reload());
  }

  protected specialistPhoto(specialistId: string): string {
    return this.professionals.avatarUrlOf(this.professionals.getById(specialistId));
  }

  protected onDateChange(event: Event): void {
    this.dateFilter.set(readEventValue(event));
    void this.reload();
  }

  protected onPaymentFilterChange(event: Event): void {
    const value = readEventValue(event);
    this.paymentFilter.set(isPaymentStatus(value) ? value : '');
    void this.reload();
  }

  protected onSpecialistChange(event: Event): void {
    this.specialistFilter.set(readEventValue(event));
    void this.reload();
  }

  protected clearFilters(): void {
    this.searchQuery.set('');
    this.dateFilter.set('');
    this.paymentFilter.set('');
    this.specialistFilter.set('');
    void this.reload();
  }

  protected async approvePayment(appointment: Appointment): Promise<void> {
    try {
      await this.appointments.updatePayment(appointment.id, 'PAID');
      this.notifications.show('Pago aprobado', `La cita de ${appointment.clientFullName} fue confirmada.`);
    } catch (error) {
      this.notifications.show('Error', getApiErrorMessage(error));
    }
  }

  protected async markStatus(appointment: Appointment, status: 'COMPLETED' | 'NO_SHOW'): Promise<void> {
    try {
      await this.appointments.updateStatus(appointment.id, status);
    } catch (error) {
      this.notifications.show('Error', getApiErrorMessage(error));
    }
  }

  protected async cancel(appointment: Appointment): Promise<void> {
    if (!window.confirm(`¿Cancelar la cita de ${appointment.clientFullName} (${appointment.serviceName})? El horario quedará libre en vivo.`)) {
      return;
    }
    try {
      await this.appointments.cancelAsStaff(appointment.id);
    } catch (error) {
      this.notifications.show('Error', getApiErrorMessage(error));
    }
  }

  protected async lookupByCode(event: Event, input: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const code = input.value.trim();
    if (!code) return;
    try {
      this.codeResult.set(await this.appointments.getByBookingCode(code));
    } catch (error) {
      this.codeResult.set(null);
      this.notifications.show('Código no encontrado', getApiErrorMessage(error));
    }
  }

  protected async cancelByCode(appointment: Appointment): Promise<void> {
    if (!window.confirm(`¿Cancelar la reserva ${appointment.bookingCode}?`)) return;
    try {
      const updated = await this.appointments.cancelByBookingCode(appointment.bookingCode);
      this.codeResult.set(updated);
      await this.reload();
    } catch (error) {
      this.notifications.show('Error al cancelar', getApiErrorMessage(error));
    }
  }

  private async reload(): Promise<void> {
    const payment = this.paymentFilter();
    await this.appointments.loadAll({
      date: this.dateFilter() || undefined,
      specialistId: this.specialistFilter() || undefined,
      paymentStatus: payment || undefined,
    }).catch(() => undefined);
  }
}
