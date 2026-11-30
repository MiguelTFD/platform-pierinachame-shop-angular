import { Component, computed, inject, signal } from '@angular/core';
import { AppointmentsService } from '../../../core/appointments.service';
import { recentMonths, shortDate } from '../../../core/dates';
import { calculateCommission, formatCurrency } from '../../../core/format';
import { readEventValue } from '../../../core/validators';
import { COMMISSION_RATE } from '../../../data/users.data';

/** Monthly commissions breakdown for a specialist based on COMPLETED + PAID appointments. */
@Component({
  standalone: true,
  selector: 'app-commissions-view',
  template: `
    <div class="bar">
      <select class="campo" (change)="selectedMonth.set(readValue($event))" aria-label="Mes">
        @for (month of months; track month.value) { <option [value]="month.value">{{ month.label }}</option> }
      </select>
      <p>Comisión provisional: {{ commissionPercent }} % de cada servicio atendido y pagado.</p>
    </div>

    <div class="stats">
      <div class="stat"><span>Servicios atendidos</span><b>{{ completedAppointments().length }}</b></div>
      <div class="stat"><span>Total vendido</span><b>{{ formatCurrency(totalSales()) }}</b></div>
      <div class="stat"><span>Tu comisión</span><b>{{ formatCurrency(totalCommission()) }}</b></div>
    </div>

    <div class="panel-box">
      <h2>Detalle</h2>
      @for (appointment of completedAppointments(); track appointment.id) {
        <div class="cita">
          <time>{{ shortDate(appointment.slotDate) }}</time>
          <div class="cita-txt"><b>{{ appointment.serviceName }}</b><span>{{ appointment.clientFullName }} · {{ formatCurrency(appointment.priceAtBooking) }}</span></div>
          <b>{{ formatCurrency(calculateCommission(appointment.priceAtBooking)) }}</b>
        </div>
      } @empty {
        <p class="mini">No hay servicios atendidos en este mes.</p>
      }
    </div>
  `
})
export class CommissionsViewComponent {
  private readonly appointments = inject(AppointmentsService);

  protected readonly commissionPercent = COMMISSION_RATE * 100;
  protected readonly formatCurrency = formatCurrency;
  protected readonly calculateCommission = calculateCommission;
  protected readonly shortDate = shortDate;
  protected readonly readValue = readEventValue;

  protected readonly months = recentMonths(3);
  protected readonly selectedMonth = signal(this.months[0].value);

  protected readonly completedAppointments = computed(() =>
    this.appointments.items()
      .filter((item) =>
        item.status === 'COMPLETED'
        && item.paymentStatus === 'PAID'
        && item.slotDate.startsWith(this.selectedMonth()))
      .sort((a, b) => b.slotDate.localeCompare(a.slotDate)));

  protected readonly totalSales = computed(() =>
    this.completedAppointments().reduce((total, item) => total + item.priceAtBooking, 0));
  protected readonly totalCommission = computed(() => calculateCommission(this.totalSales()));
}
