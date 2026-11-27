import { Component, computed, inject } from '@angular/core';
import { AppointmentsService } from '../../../core/appointments.service';
import { AuthService } from '../../../core/auth.service';
import { addDays, formatTimeAMPM, shortDate, startOfWeek, todayISO } from '../../../core/dates';
import { calculateCommission, compareAppointmentsByDateTime, formatCurrency } from '../../../core/format';
import { Appointment } from '../../../core/models';
import { ProductsService } from '../../../core/products.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Panel home overview. Admin sees studio-wide stats; professionals see their own. */
@Component({
  standalone: true,
  selector: 'app-dashboard-view',
  imports: [AvatarComponent],
  template: `
    <p class="hello">
      Hola, {{ firstName() }}.
      {{ auth.isAdmin() ? 'Así va tu estudio hoy, ' : 'Esto es lo que tienes hoy, ' }}{{ shortDate(today) }}.
    </p>

    <div class="stats">
      <div class="stat"><span>Citas de hoy</span><b>{{ todayAppointments().length }}</b></div>
      @if (auth.isAdmin()) {
        <div class="stat"><span>Por confirmar</span><b>{{ pendingCount() }}</b></div>
        <div class="stat"><span>Cobrado hoy</span><b>{{ formatCurrency(collectedToday()) }}</b></div>
        <div class="stat"><span>Productos con stock bajo</span><b>{{ products.lowStock().length }}</b></div>
      } @else {
        <div class="stat"><span>Clientas esta semana</span><b>{{ weeklyClients() }}</b></div>
        <div class="stat"><span>Comisión del mes</span><b>{{ formatCurrency(monthlyCommission()) }}</b></div>
      }
    </div>

    <div class="panel-box">
      <h2>Citas de hoy</h2>
      @for (appointment of todayAppointments(); track appointment.id) {
        <div class="cita">
          <time>{{ formatTimeAMPM(appointment.time) }}</time>
          @if (auth.isAdmin()) {
            <app-avatar [name]="professionalInfo(appointment).name" [photo]="professionalInfo(appointment).photo" [size]="36" />
          }
          <div class="cita-txt">
            <b>{{ appointment.service }}</b>
            <span>{{ appointment.clientName }} · {{ appointment.category || 'Asesoría' }} · {{ assigneeLabel(appointment) }} · {{ appointment.duration }} min</span>
          </div>
          <span [class]="'estado estado-' + appointment.status">{{ appointment.status }}</span>
        </div>
      } @empty {
        <p class="mini">No hay citas para hoy.</p>
      }
    </div>

    <div class="panel-box">
      <h2>Próximos días</h2>
      @for (appointment of upcomingAppointments(); track appointment.id) {
        <div class="cita">
          <time>{{ shortDate(appointment.date) }}<br><small>{{ formatTimeAMPM(appointment.time) }}</small></time>
          <div class="cita-txt">
            <b>{{ appointment.service }}</b>
            <span>{{ appointment.clientName }} · {{ appointment.category || 'Asesoría' }} · {{ assigneeLabel(appointment) }}</span>
          </div>
          <span [class]="'estado estado-' + appointment.status">{{ appointment.status }}</span>
        </div>
      } @empty {
        <p class="mini">No hay citas en los próximos días.</p>
      }
    </div>
  `
})
export class DashboardViewComponent {
  protected readonly auth = inject(AuthService);
  protected readonly products = inject(ProductsService);
  private readonly appointments = inject(AppointmentsService);
  private readonly professionals = inject(ProfessionalsService);

  protected readonly today = todayISO();
  protected readonly shortDate = shortDate;
  protected readonly formatTimeAMPM = formatTimeAMPM;
  protected readonly formatCurrency = formatCurrency;

  protected readonly firstName = computed(() => this.auth.displayName().split(' ')[0]);

  private readonly visibleAppointments = computed(() =>
    this.appointments.items().filter((item) => item.status !== 'cancelada' && this.auth.canView(item)));

  protected readonly todayAppointments = computed(() =>
    this.visibleAppointments()
      .filter((item) => item.date === this.today)
      .sort((a, b) => a.time.localeCompare(b.time)));

  protected readonly upcomingAppointments = computed(() => {
    const limit = addDays(this.today, 7);
    return this.visibleAppointments()
      .filter((item) => item.date > this.today && item.date <= limit)
      .sort(compareAppointmentsByDateTime)
      .slice(0, 8);
  });

  protected readonly pendingCount = computed(() =>
    this.appointments.items().filter((item) => item.status === 'pendiente' && item.date >= this.today).length);

  protected readonly collectedToday = computed(() =>
    this.appointments.items().reduce((total, item) =>
      total + (item.payment?.date === this.today ? item.payment.amount : 0), 0));

  protected readonly weeklyClients = computed(() => {
    const from = startOfWeek(this.today);
    const to = addDays(from, 6);
    return new Set(
      this.visibleAppointments()
        .filter((item) => item.date >= from && item.date <= to)
        .map((item) => item.phone),
    ).size;
  });

  protected readonly monthlyCommission = computed(() => {
    const month = this.today.slice(0, 7);
    const professionalId = this.auth.session()?.professionalId ?? '';
    return this.visibleAppointments()
      .filter((item) => item.status === 'atendida' && item.date.startsWith(month) && item.professionalId === professionalId)
      .reduce((total, item) => total + calculateCommission(item.price), 0);
  });

  protected assigneeLabel(appointment: Appointment): string {
    return appointment.professionalId === this.auth.session()?.professionalId
      ? 'te toca a ti'
      : this.professionalInfo(appointment).name;
  }

  protected professionalInfo(appointment: Appointment): { name: string; photo: string } {
    return this.professionals.getById(appointment.professionalId) ?? { name: 'Sin asignar', photo: '' };
  }
}
