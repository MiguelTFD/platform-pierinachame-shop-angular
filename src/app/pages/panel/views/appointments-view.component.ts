import { Component, computed, inject, signal } from '@angular/core';
import { AppointmentsService } from '../../../core/appointments.service';
import { formatTimeAMPM, shortDate, todayISO } from '../../../core/dates';
import { compareAppointmentsByDateTime, formatCurrency } from '../../../core/format';
import { APPOINTMENT_STATUSES, Appointment, isAppointmentStatus } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { AppointmentDrawerComponent } from '../drawers/appointment-drawer.component';

const DATE_RANGES = ['upcoming', 'today', 'past', 'all'] as const;
type DateRange = (typeof DATE_RANGES)[number];

function isDateRange(value: string): value is DateRange {
  return (DATE_RANGES as readonly string[]).includes(value);
}

/** Appointments list with filters, inline status updates, and WhatsApp links. */
@Component({
  standalone: true,
  selector: 'app-appointments-view',
  imports: [AvatarComponent, AppointmentDrawerComponent],
  template: `
    <div class="bar">
      <div class="filtros">
        <input class="campo" type="search" placeholder="Buscar clienta o servicio" [value]="searchQuery()" (input)="searchQuery.set(readValue($event))">
        <select class="campo" [value]="dateRange()" (change)="onRangeChange($event)" aria-label="Rango">
          <option value="upcoming">Próximas</option>
          <option value="today">Hoy</option>
          <option value="past">Pasadas</option>
          <option value="all">Todas</option>
        </select>
        <select class="campo" (change)="statusFilter.set(readValue($event))" aria-label="Estado">
          <option value="">Todos los estados</option>
          @for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }
        </select>
        <select class="campo" (change)="professionalFilter.set(readValue($event))" aria-label="Profesional">
          <option value="">Todas las profesionales</option>
          @for (pro of professionals.items(); track pro.id) { <option [value]="pro.id">{{ pro.name }}</option> }
        </select>
      </div>
      <button class="btn-sm" type="button" (click)="openDrawer(null)"><i class="fa-solid fa-plus"></i> Nueva cita</button>
    </div>

    <p class="mini">{{ filteredAppointments().length }} citas</p>
    @if (filteredAppointments().length) {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead>
            <tr><th>Día y hora</th><th>Clienta</th><th>Servicio</th><th>Profesional</th><th>Estado</th><th><span class="sr">Acciones</span></th></tr>
          </thead>
          <tbody>
            @for (appointment of filteredAppointments(); track appointment.id) {
              <tr>
                <td data-label="Día y hora"><b>{{ shortDate(appointment.date) }}</b><br><span class="mini">{{ formatTimeAMPM(appointment.time) }}</span></td>
                <td data-label="Clienta">{{ appointment.clientName }}<br><span class="mini">{{ appointment.phone }}</span></td>
                <td data-label="Servicio">{{ appointment.service }}<br><span class="mini">{{ appointment.duration }} min · {{ formatCurrency(appointment.price) }}</span></td>
                <td data-label="Profesional">
                  <span class="fila-avatar">
                    <app-avatar [name]="professionalName(appointment)" [photo]="professionalPhoto(appointment)" [size]="28" />{{ professionalName(appointment) }}
                  </span>
                </td>
                <td data-label="Estado">
                  <select [class]="'campo estado-select estado-' + appointment.status" [value]="appointment.status"
                          (change)="onStatusChange(appointment, $event)" [attr.aria-label]="'Estado de la cita de ' + appointment.clientName">
                    @for (status of statuses; track status) { <option [value]="status" [selected]="status === appointment.status">{{ status }}</option> }
                  </select>
                </td>
                <td class="acc">
                  <a class="icon-btn" [href]="appointments.clientWhatsappUrl(appointment)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp a ' + appointment.clientName">
                    <i class="fa-brands fa-whatsapp"></i>
                  </a>
                  <button class="icon-btn" type="button" [attr.aria-label]="'Editar cita de ' + appointment.clientName" (click)="openDrawer(appointment)">
                    <i class="fa-solid fa-pen"></i>
                  </button>
                  <button class="icon-btn" type="button" [attr.aria-label]="'Eliminar cita de ' + appointment.clientName" (click)="remove(appointment)">
                    <i class="fa-regular fa-trash-can"></i>
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty"><i class="fa-regular fa-calendar"></i><h2>Sin citas</h2><p>No hay citas con esos filtros.</p></div>
    }

    <app-appointment-drawer [open]="drawerOpen()" [appointment]="selectedAppointment()" (close)="drawerOpen.set(false)" />
  `
})
export class AppointmentsViewComponent {
  protected readonly appointments = inject(AppointmentsService);
  protected readonly professionals = inject(ProfessionalsService);

  protected readonly statuses = APPOINTMENT_STATUSES;
  protected readonly shortDate = shortDate;
  protected readonly formatTimeAMPM = formatTimeAMPM;
  protected readonly formatCurrency = formatCurrency;
  protected readonly readValue = readEventValue;

  protected readonly searchQuery = signal('');
  protected readonly dateRange = signal<DateRange>('upcoming');
  protected readonly statusFilter = signal('');
  protected readonly professionalFilter = signal('');
  protected readonly drawerOpen = signal(false);
  protected readonly selectedAppointment = signal<Appointment | null>(null);

  protected readonly filteredAppointments = computed(() => {
    const today = todayISO();
    const query = this.searchQuery().trim().toLowerCase();
    const range = this.dateRange();
    const list = this.appointments.items().filter((item) =>
      (range === 'all' || (range === 'today' && item.date === today) || (range === 'upcoming' && item.date >= today) || (range === 'past' && item.date < today))
      && (!this.statusFilter() || item.status === this.statusFilter())
      && (!this.professionalFilter() || item.professionalId === this.professionalFilter())
      && (!query || item.clientName.toLowerCase().includes(query) || item.service.toLowerCase().includes(query) || item.phone.includes(query)));
    return range === 'past' || range === 'all'
      ? list.sort((a, b) => compareAppointmentsByDateTime(b, a))
      : list.sort(compareAppointmentsByDateTime);
  });

  protected onRangeChange(event: Event): void {
    const value = readEventValue(event);
    if (isDateRange(value)) this.dateRange.set(value);
  }

  protected professionalName(appointment: Appointment): string {
    return this.professionals.getName(appointment.professionalId);
  }

  protected professionalPhoto(appointment: Appointment): string {
    return this.professionals.getById(appointment.professionalId)?.photo ?? '';
  }

  protected onStatusChange(appointment: Appointment, event: Event): void {
    const value = readEventValue(event);
    if (isAppointmentStatus(value)) this.appointments.changeStatus(appointment.id, value);
  }

  protected openDrawer(appointment: Appointment | null): void {
    this.selectedAppointment.set(appointment);
    this.drawerOpen.set(true);
  }

  protected remove(appointment: Appointment): void {
    if (window.confirm(`¿Eliminar la cita de ${appointment.clientName} (${appointment.service})?`)) {
      this.appointments.remove(appointment.id);
    }
  }
}
