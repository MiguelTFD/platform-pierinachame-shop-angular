import { Component, computed, inject } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { AppointmentsService } from '../../../core/appointments.service';
import { AuthService } from '../../../core/auth.service';
import { addDays, formatTimeAMPM, shortDate, startOfWeek, todayISO } from '../../../core/dates';
import {
  appointmentStatusCssClass, appointmentStatusLabel, calculateCommission,
  compareAppointmentsByDateTime, formatCurrency, normalizeTimeHHMM, paymentStatusLabel,
} from '../../../core/format';
import { Appointment } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { ServicesService } from '../../../core/services.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Panel home overview. Admin sees studio-wide stats; professionals see their own paid agenda. */
@Component({
  standalone: true,
  selector: 'app-dashboard-view',
  imports: [AvatarComponent],
  template: `
    <p class="hello">
      Hola, {{ firstName() }}.
      {{ auth.isAdmin() ? 'Así va tu estudio hoy, ' : 'Estas son tus citas pagadas para hoy, ' }}{{ shortDate(today) }}.
    </p>

    <div class="stats">
      <div class="stat"><span>Citas de hoy</span><b>{{ todayAppointments().length }}</b></div>
      @if (auth.isAdmin()) {
        <div class="stat"><span>Solicitudes por validar</span><b>{{ appointments.pendingRequests().length }}</b></div>
        <div class="stat"><span>Cobrado hoy</span><b>{{ formatCurrency(collectedToday()) }}</b></div>
        <div class="stat"><span>Servicios activos</span><b>{{ services.activeItems().length }}</b></div>
      } @else {
        <div class="stat"><span>Clientas esta semana</span><b>{{ weeklyClients() }}</b></div>
        <div class="stat"><span>Comisión del mes</span><b>{{ formatCurrency(monthlyCommission()) }}</b></div>
      }
    </div>

    <div class="panel-box">
      <h2>Citas de hoy</h2>
      @for (appointment of todayAppointments(); track appointment.id) {
        <div class="cita">
          <time>{{ formatTime(appointment.startTime) }}</time>
          @if (auth.isAdmin()) {
            <app-avatar [name]="appointment.specialistName" [photo]="specialistPhoto(appointment.specialistId)" [size]="36" />
          }
          <div class="cita-txt">
            <b>{{ appointment.serviceName }}</b>
            <span>{{ appointment.clientFullName }} · {{ appointment.specialistName }} · {{ appointment.serviceDurationMinutes }} min · {{ paymentLabel(appointment.paymentStatus) }}</span>
          </div>
          <span [class]="'estado ' + statusCssClass(appointment.status)">{{ statusLabel(appointment.status) }}</span>
          @if (!auth.isAdmin() && appointment.status === 'CONFIRMED' && appointment.paymentStatus === 'PAID') {
            <button class="btn-sm" type="button" (click)="markStatus(appointment, 'COMPLETED')">Atendida</button>
          }
        </div>
      } @empty {
        <p class="mini">No hay citas para hoy.</p>
      }
    </div>

    <div class="panel-box">
      <h2>Próximos días</h2>
      @for (appointment of upcomingAppointments(); track appointment.id) {
        <div class="cita">
          <time>{{ shortDate(appointment.slotDate) }}<br><small>{{ formatTime(appointment.startTime) }}</small></time>
          <div class="cita-txt">
            <b>{{ appointment.serviceName }}</b>
            <span>{{ appointment.clientFullName }} · {{ appointment.specialistName }} · {{ paymentLabel(appointment.paymentStatus) }}</span>
          </div>
          <span [class]="'estado ' + statusCssClass(appointment.status)">{{ statusLabel(appointment.status) }}</span>
        </div>
      } @empty {
        <p class="mini">No hay citas en los próximos días.</p>
      }
    </div>
  `
})
export class DashboardViewComponent {
  protected readonly auth = inject(AuthService);
  protected readonly services = inject(ServicesService);
  protected readonly appointments = inject(AppointmentsService);
  private readonly professionals = inject(ProfessionalsService);
  private readonly notifications = inject(NotificationsService);

  protected readonly today = todayISO();
  protected readonly shortDate = shortDate;
  protected readonly formatCurrency = formatCurrency;
  protected readonly formatTime = (time: string) => formatTimeAMPM(normalizeTimeHHMM(time));
  protected readonly statusLabel = appointmentStatusLabel;
  protected readonly statusCssClass = appointmentStatusCssClass;
  protected readonly paymentLabel = paymentStatusLabel;

  protected readonly firstName = computed(() => this.auth.displayName().split(' ')[0]);

  private readonly activeAppointments = computed(() =>
    this.appointments.items().filter((item) => item.status !== 'CANCELLED' && item.status !== 'NO_SHOW'));

  protected readonly todayAppointments = computed(() =>
    this.activeAppointments()
      .filter((item) => item.slotDate === this.today)
      .sort(compareAppointmentsByDateTime));

  protected readonly upcomingAppointments = computed(() => {
    const limit = addDays(this.today, 7);
    return this.activeAppointments()
      .filter((item) => item.slotDate > this.today && item.slotDate <= limit)
      .sort(compareAppointmentsByDateTime)
      .slice(0, 8);
  });

  protected readonly collectedToday = computed(() =>
    this.appointments.items().reduce((total, item) => {
      const paidDate = item.paidAt?.slice(0, 10) ?? item.slotDate;
      return total + (item.paymentStatus === 'PAID' && paidDate === this.today ? item.priceAtBooking : 0);
    }, 0));

  protected readonly weeklyClients = computed(() => {
    const from = startOfWeek(this.today);
    const to = addDays(from, 6);
    return new Set(
      this.activeAppointments()
        .filter((item) => item.slotDate >= from && item.slotDate <= to)
        .map((item) => item.clientPhone || item.clientEmail),
    ).size;
  });

  protected readonly monthlyCommission = computed(() => {
    const month = this.today.slice(0, 7);
    return this.appointments.items()
      .filter((item) => item.status === 'COMPLETED' && item.paymentStatus === 'PAID' && item.slotDate.startsWith(month))
      .reduce((total, item) => total + calculateCommission(item.priceAtBooking), 0);
  });

  protected specialistPhoto(specialistId: string): string {
    return this.professionals.avatarUrlOf(this.professionals.getById(specialistId));
  }

  protected async markStatus(appointment: Appointment, status: 'COMPLETED' | 'NO_SHOW'): Promise<void> {
    try {
      await this.appointments.updateStatus(appointment.id, status);
    } catch (error) {
      this.notifications.show('Error al actualizar cita', getApiErrorMessage(error));
    }
  }
}
