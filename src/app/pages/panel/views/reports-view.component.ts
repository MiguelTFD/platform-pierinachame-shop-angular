import { Component, computed, inject, signal } from '@angular/core';
import { groupCounts, groupRevenue, normalizeBars } from '../../../core/analytics';
import { AppointmentsService } from '../../../core/appointments.service';
import { recentMonths } from '../../../core/dates';
import { formatCurrency } from '../../../core/format';
import { specialistFullName } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Monthly studio reports: revenue, completed appointments, and top services. */
@Component({
  standalone: true,
  selector: 'app-reports-view',
  imports: [AvatarComponent],
  template: `
    <div class="bar">
      <select class="campo" (change)="selectedMonth.set(readValue($event))" aria-label="Mes">
        @for (month of months; track month.value) { <option [value]="month.value">{{ month.label }}</option> }
      </select>
      <p>Solo cuenta citas atendidas y pagos confirmados (PAID).</p>
    </div>

    <div class="stats">
      <div class="stat"><span>Ingresos</span><b>{{ formatCurrency(revenue()) }}</b></div>
      <div class="stat"><span>Citas atendidas</span><b>{{ completedAppointments().length }}</b></div>
      <div class="stat"><span>Ticket promedio</span><b>{{ formatCurrency(averageTicket()) }}</b></div>
      <div class="stat"><span>Cancelaciones</span><b>{{ cancellationRate() }} %</b></div>
    </div>

    <div class="panel-grid-2">
      <div class="panel-box">
        <h2>Ingresos por especialidad</h2>
        @for (bar of bySpecialty(); track bar.label) {
          <div class="barra-fila"><span>{{ bar.label }}</span><div class="barra"><i [style.width.%]="bar.percentage"></i></div><b>{{ formatCurrency(bar.value) }}</b></div>
        } @empty { <p class="mini">Sin datos este mes.</p> }
      </div>
      <div class="panel-box">
        <h2>Citas por especialista</h2>
        @for (bar of byProfessional(); track bar.label) {
          <div class="barra-fila">
            <span class="fila-avatar"><app-avatar [name]="bar.label" [photo]="bar.photo" [size]="26" />{{ bar.label }}</span>
            <div class="barra"><i [style.width.%]="bar.percentage"></i></div><b>{{ bar.value }} citas</b>
          </div>
        } @empty { <p class="mini">Sin datos este mes.</p> }
      </div>
    </div>

    <div class="panel-box">
      <h2>Servicios más pedidos</h2>
      @for (bar of topServices(); track bar.label) {
        <div class="barra-fila"><span>{{ bar.label }}</span><div class="barra"><i [style.width.%]="bar.percentage"></i></div><b>{{ bar.value }}</b></div>
      } @empty { <p class="mini">Sin datos este mes.</p> }
    </div>
  `
})
export class ReportsViewComponent {
  private readonly appointments = inject(AppointmentsService);
  private readonly professionals = inject(ProfessionalsService);
  protected readonly formatCurrency = formatCurrency;
  protected readonly readValue = readEventValue;

  protected readonly months = recentMonths(3);
  protected readonly selectedMonth = signal(this.months[0].value);

  private readonly monthlyAppointments = computed(() =>
    this.appointments.items().filter((item) => item.slotDate.startsWith(this.selectedMonth())));
  protected readonly completedAppointments = computed(() =>
    this.monthlyAppointments().filter((item) => item.status === 'COMPLETED'));
  protected readonly revenue = computed(() =>
    this.completedAppointments().reduce((total, item) =>
      total + (item.paymentStatus === 'PAID' ? item.priceAtBooking : 0), 0));
  protected readonly averageTicket = computed(() =>
    Math.round(this.revenue() / Math.max(1, this.completedAppointments().filter((item) => item.paymentStatus === 'PAID').length)));
  protected readonly cancellationRate = computed(() => {
    const total = this.monthlyAppointments().length;
    return total
      ? Math.round((this.monthlyAppointments().filter((item) => item.status === 'CANCELLED').length / total) * 100)
      : 0;
  });

  protected readonly bySpecialty = computed(() =>
    groupRevenue(this.completedAppointments(), (item) => item.specialistSpecialty || 'General'));

  protected readonly byProfessional = computed(() => {
    const counts = new Map<string, number>();
    for (const item of this.completedAppointments()) {
      counts.set(item.specialistId, (counts.get(item.specialistId) ?? 0) + 1);
    }
    const list = this.professionals.items()
      .map((pro) => ({
        label: specialistFullName(pro),
        photo: this.professionals.avatarUrlOf(pro),
        value: counts.get(pro.id) ?? 0,
      }))
      .sort((a, b) => b.value - a.value);
    const bars = normalizeBars(list);
    return bars.map((bar, index) => ({ ...bar, photo: list[index].photo }));
  });

  protected readonly topServices = computed(() =>
    groupCounts(this.completedAppointments(), (item) => item.serviceName, 5));
}
