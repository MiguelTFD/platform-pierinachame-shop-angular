import { Component, afterNextRender, computed, inject } from '@angular/core';
import { groupRevenue } from '../../../core/analytics';
import { getApiErrorMessage } from '../../../core/api-error';
import { AppointmentsService } from '../../../core/appointments.service';
import { formatTimeAMPM, shortDate, startOfWeek, todayISO } from '../../../core/dates';
import { compareAppointmentsByDateTime, formatCurrency, normalizeTimeHHMM } from '../../../core/format';
import { Appointment } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';

/** Admin payments & booking requests console: validate UNPAID requests (PAID/REFUNDED) and view revenue. */
@Component({
  standalone: true,
  selector: 'app-cash-register-view',
  template: `
    <div class="stats">
      <div class="stat"><span>Cobrado hoy</span><b>{{ formatCurrency(collectedToday()) }}</b></div>
      <div class="stat"><span>Cobrado esta semana</span><b>{{ formatCurrency(collectedThisWeek()) }}</b></div>
      <div class="stat"><span>Cobrado este mes</span><b>{{ formatCurrency(collectedThisMonth()) }}</b></div>
      <div class="stat"><span>Solicitudes sin pagar</span><b>{{ formatCurrency(pendingTotal()) }}</b></div>
    </div>

    <div class="panel-box">
      <div class="cat-sub">
        <h2>Solicitudes pendientes de pago</h2>
        <button class="btn-sm btn-ghost" type="button" (click)="reload()">Actualizar</button>
      </div>
      <p class="mini">Al aprobar el pago, la cita pasa a Confirmada y aparece al instante en la agenda de la especialista.</p>
      @if (pendingRequests().length) {
        <div class="table-wrap plano">
          <table class="tabla-movil">
            <thead><tr><th>Día</th><th>Clienta</th><th>Servicio</th><th>Especialista</th><th>Monto</th><th></th></tr></thead>
            <tbody>
              @for (appointment of pendingRequests(); track appointment.id) {
                <tr>
                  <td data-label="Día">{{ shortDate(appointment.slotDate) }}<br><span class="mini">{{ formatTime(appointment.startTime) }}</span></td>
                  <td data-label="Clienta">{{ appointment.clientFullName }}<br><span class="mini">{{ appointment.clientPhone }}</span></td>
                  <td data-label="Servicio">{{ appointment.serviceName }}</td>
                  <td data-label="Especialista">{{ appointment.specialistName }}</td>
                  <td data-label="Monto"><b>{{ formatCurrency(appointment.priceAtBooking) }}</b></td>
                  <td class="acc">
                    <button class="btn-sm" type="button" (click)="approve(appointment)">Aprobar pago</button>
                    <button class="btn-sm btn-ghost" type="button" (click)="reject(appointment)">Rechazar</button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="mini">No hay solicitudes pendientes por validar. 🎉</p>
      }
    </div>

    <div class="panel-grid-2">
      <div class="panel-box">
        <h2>Ingresos del mes por especialista</h2>
        @for (bar of bySpecialist(); track bar.label) {
          <div class="barra-fila">
            <span>{{ bar.label }}</span>
            <div class="barra"><i [style.width.%]="bar.percentage"></i></div>
            <b>{{ formatCurrency(bar.value) }}</b>
          </div>
        } @empty {
          <p class="mini">Aún no hay pagos registrados este mes.</p>
        }
      </div>
      <div class="panel-box">
        <h2>Últimos pagos confirmados</h2>
        @for (appointment of recentPayments(); track appointment.id) {
          <div class="cita">
            <time>{{ shortDate(paidDateOf(appointment)) }}</time>
            <div class="cita-txt"><b>{{ appointment.clientFullName }}</b><span>{{ appointment.serviceName }} · {{ appointment.specialistName }}</span></div>
            <b>{{ formatCurrency(appointment.priceAtBooking) }}</b>
            <button class="icon-btn" type="button" title="Marcar reembolsado" (click)="refund(appointment)">
              <i class="fa-solid fa-rotate-left"></i>
            </button>
          </div>
        } @empty {
          <p class="mini">Aún no hay pagos.</p>
        }
      </div>
    </div>
  `
})
export class CashRegisterViewComponent {
  protected readonly appointments = inject(AppointmentsService);
  private readonly notifications = inject(NotificationsService);

  protected readonly formatCurrency = formatCurrency;
  protected readonly shortDate = shortDate;
  protected readonly formatTime = (time: string) => formatTimeAMPM(normalizeTimeHHMM(time));

  private readonly today = todayISO();
  private readonly weekStart = startOfWeek(this.today);
  private readonly currentMonth = this.today.slice(0, 7);

  protected readonly pendingRequests = computed(() =>
    [...this.appointments.pendingRequests()].sort(compareAppointmentsByDateTime));

  private readonly paidAppointments = computed(() =>
    this.appointments.items().filter((item) => item.paymentStatus === 'PAID'));

  protected readonly collectedToday = computed(() => this.sumInRange(this.today, this.today));
  protected readonly collectedThisWeek = computed(() => this.sumInRange(this.weekStart, this.today));
  protected readonly collectedThisMonth = computed(() => this.sumInRange(`${this.currentMonth}-01`, this.today));

  protected readonly pendingTotal = computed(() =>
    this.pendingRequests().reduce((total, item) => total + item.priceAtBooking, 0));

  protected readonly recentPayments = computed(() =>
    [...this.paidAppointments()]
      .sort((a, b) => (this.paidDateOf(b) + b.startTime).localeCompare(this.paidDateOf(a) + a.startTime))
      .slice(0, 8));

  protected readonly bySpecialist = computed(() => {
    const monthly = this.paidAppointments().filter((item) => this.paidDateOf(item).startsWith(this.currentMonth));
    return groupRevenue(monthly, (item) => item.specialistName);
  });

  constructor() {
    afterNextRender(() => void this.reload());
  }

  protected paidDateOf(appointment: Appointment): string {
    return appointment.paidAt?.slice(0, 10) ?? appointment.slotDate;
  }

  protected async reload(): Promise<void> {
    await Promise.allSettled([this.appointments.loadRequests(), this.appointments.loadAll()]);
  }

  protected async approve(appointment: Appointment): Promise<void> {
    try {
      await this.appointments.updatePayment(appointment.id, 'PAID');
      this.notifications.show('Pago aprobado', `${appointment.clientFullName} confirmada.`);
    } catch (error) {
      this.notifications.show('Error al aprobar pago', getApiErrorMessage(error));
    }
  }

  protected async reject(appointment: Appointment): Promise<void> {
    if (!window.confirm(`¿Rechazar y cancelar la solicitud de ${appointment.clientFullName}?`)) return;
    try {
      await this.appointments.cancelAsStaff(appointment.id);
    } catch (error) {
      this.notifications.show('Error al cancelar', getApiErrorMessage(error));
    }
  }

  protected async refund(appointment: Appointment): Promise<void> {
    if (!window.confirm(`¿Marcar el pago de ${appointment.clientFullName} como reembolsado?`)) return;
    try {
      await this.appointments.updatePayment(appointment.id, 'REFUNDED');
    } catch (error) {
      this.notifications.show('Error al reembolsar', getApiErrorMessage(error));
    }
  }

  private sumInRange(from: string, to: string): number {
    return this.paidAppointments()
      .filter((item) => {
        const date = this.paidDateOf(item);
        return date >= from && date <= to;
      })
      .reduce((total, item) => total + item.priceAtBooking, 0);
  }
}
