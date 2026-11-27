import { Component, computed, inject, signal } from '@angular/core';
import { normalizeBars } from '../../../core/analytics';
import { AppointmentsService } from '../../../core/appointments.service';
import { formatTimeAMPM, shortDate, startOfWeek, todayISO } from '../../../core/dates';
import { compareAppointmentsByDateTime, formatCurrency } from '../../../core/format';
import {
  Appointment, PAYMENT_METHODS, PaidAppointment, isPaidAppointment, isPaymentMethod,
} from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';

/** Cash register: collected payments and pending balances. */
@Component({
  standalone: true,
  selector: 'app-cash-register-view',
  template: `
    <div class="stats">
      <div class="stat"><span>Cobrado hoy</span><b>{{ formatCurrency(collectedToday()) }}</b></div>
      <div class="stat"><span>Cobrado esta semana</span><b>{{ formatCurrency(collectedThisWeek()) }}</b></div>
      <div class="stat"><span>Cobrado este mes</span><b>{{ formatCurrency(collectedThisMonth()) }}</b></div>
      <div class="stat"><span>Por cobrar</span><b>{{ formatCurrency(pendingTotal()) }}</b></div>
    </div>

    <div class="panel-box">
      <div class="cat-sub">
        <h2>Por cobrar</h2>
        <label class="check">
          <input type="checkbox" [checked]="includeUpcoming()" (change)="includeUpcoming.set(!includeUpcoming())">
          <span>Incluir citas de días siguientes (adelantos)</span>
        </label>
      </div>
      <p class="mini">
        {{ includeUpcoming() ? 'Todas las citas sin pago, también las que aún no llegan.' : 'Citas de hoy o días anteriores que aún no tienen pago. Las de días siguientes se ven en Agenda y Citas.' }}
      </p>
      @if (unpaidAppointments().length) {
        <div class="table-wrap plano">
          <table class="tabla-movil">
            <thead><tr><th>Día</th><th>Clienta</th><th>Servicio</th><th>Profesional</th><th>Monto</th><th>Método</th><th></th></tr></thead>
            <tbody>
              @for (appointment of unpaidAppointments(); track appointment.id) {
                <tr>
                  <td data-label="Día">{{ shortDate(appointment.date) }}<br><span class="mini">{{ formatTimeAMPM(appointment.time) }}</span></td>
                  <td data-label="Clienta">{{ appointment.clientName }}</td>
                  <td data-label="Servicio">{{ appointment.service }}</td>
                  <td data-label="Profesional">{{ professionals.getName(appointment.professionalId) }}</td>
                  <td data-label="Monto"><b>{{ formatCurrency(appointment.price) }}</b></td>
                  <td data-label="Método">
                    <select class="campo" #methodSelect [attr.aria-label]="'Método de pago de ' + appointment.clientName">
                      @for (method of paymentMethods; track method) { <option [value]="method">{{ method }}</option> }
                    </select>
                  </td>
                  <td class="acc"><button class="btn-sm" type="button" (click)="charge(appointment, methodSelect.value)">Cobrar</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="mini">Todo está cobrado. 🎉</p>
      }
    </div>

    <div class="panel-grid-2">
      <div class="panel-box">
        <h2>Este mes por método</h2>
        @for (bar of byMethod(); track bar.label) {
          <div class="barra-fila">
            <span>{{ bar.label }}</span>
            <div class="barra"><i [style.width.%]="bar.percentage"></i></div>
            <b>{{ formatCurrency(bar.value) }}</b>
          </div>
        }
      </div>
      <div class="panel-box">
        <h2>Últimos pagos</h2>
        @for (appointment of recentPayments(); track appointment.id) {
          <div class="cita">
            <time>{{ shortDate(appointment.payment.date) }}</time>
            <div class="cita-txt"><b>{{ appointment.clientName }}</b><span>{{ appointment.service }} · {{ appointment.payment.method }}</span></div>
            <b>{{ formatCurrency(appointment.payment.amount) }}</b>
          </div>
        } @empty {
          <p class="mini">Aún no hay pagos.</p>
        }
      </div>
    </div>
  `
})
export class CashRegisterViewComponent {
  private readonly appointments = inject(AppointmentsService);
  protected readonly professionals = inject(ProfessionalsService);

  protected readonly paymentMethods = PAYMENT_METHODS;
  protected readonly formatCurrency = formatCurrency;
  protected readonly shortDate = shortDate;
  protected readonly formatTimeAMPM = formatTimeAMPM;

  private readonly today = todayISO();
  private readonly weekStart = startOfWeek(this.today);
  private readonly currentMonth = this.today.slice(0, 7);

  protected readonly includeUpcoming = signal(false);

  private readonly paidAppointments = computed<PaidAppointment[]>(() =>
    this.appointments.items().filter(isPaidAppointment));

  protected readonly collectedToday = computed(() => this.sumInRange(this.today, this.today));
  protected readonly collectedThisWeek = computed(() => this.sumInRange(this.weekStart, this.today));
  protected readonly collectedThisMonth = computed(() => this.sumInRange(`${this.currentMonth}-01`, this.today));

  protected readonly unpaidAppointments = computed(() =>
    this.appointments.items()
      .filter((item) => !item.payment && item.status !== 'cancelada' && (this.includeUpcoming() || item.date <= this.today) && item.price > 0)
      .sort(compareAppointmentsByDateTime));

  protected readonly pendingTotal = computed(() =>
    this.unpaidAppointments().reduce((total, item) => total + item.price, 0));

  protected readonly recentPayments = computed(() =>
    [...this.paidAppointments()]
      .sort((a, b) => (b.payment.date + b.time).localeCompare(a.payment.date + a.time))
      .slice(0, 8));

  protected readonly byMethod = computed(() => {
    const monthly = this.paidAppointments().filter((item) => item.payment.date.startsWith(this.currentMonth));
    return normalizeBars(
      this.paymentMethods.map((label) => ({
        label,
        value: monthly
          .filter((item) => item.payment.method === label)
          .reduce((total, item) => total + item.payment.amount, 0),
      })),
    );
  });

  private sumInRange(from: string, to: string): number {
    return this.paidAppointments()
      .filter((item) => item.payment.date >= from && item.payment.date <= to)
      .reduce((total, item) => total + item.payment.amount, 0);
  }

  protected charge(appointment: Appointment, method: string): void {
    if (isPaymentMethod(method)) this.appointments.charge(appointment.id, method);
  }
}
