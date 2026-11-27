import { Component, computed, inject, signal } from '@angular/core';
import { AppointmentsService } from '../../../core/appointments.service';
import {
  OPENING_MINUTE, SLOT_STEP_MINUTES, TIME_SLOTS, addDays, formatTimeAMPM, longDate, toMinutes, todayISO,
} from '../../../core/dates';
import { Appointment } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { AppointmentDrawerComponent } from '../drawers/appointment-drawer.component';

const ROW_HEIGHT_PX = 34;

/** Daily agenda grid: one column per active professional with appointment blocks. */
@Component({
  standalone: true,
  selector: 'app-agenda-view',
  imports: [AvatarComponent, AppointmentDrawerComponent],
  template: `
    <div class="bar">
      <div class="dia-nav">
        <button class="icon-btn" type="button" aria-label="Día anterior" (click)="shiftDay(-1)"><i class="fa-solid fa-chevron-left"></i></button>
        <input class="campo" type="date" [value]="selectedDate()" (change)="onDateChange($event)" aria-label="Fecha">
        <button class="icon-btn" type="button" aria-label="Día siguiente" (click)="shiftDay(1)"><i class="fa-solid fa-chevron-right"></i></button>
        <button class="btn-sm btn-ghost" type="button" (click)="selectedDate.set(today)">Hoy</button>
        <p>{{ longDate(selectedDate()) }} · {{ dayAppointments().length }} citas</p>
      </div>
      <button class="btn-sm" type="button" (click)="openDrawer(null)"><i class="fa-solid fa-plus"></i> Nueva cita</button>
    </div>

    <div class="agenda" [style.--cols]="professionals.activeItems().length">
      <div class="agenda-head">
        <span></span>
        @for (pro of professionals.activeItems(); track pro.id) {
          <div class="agenda-pro"><app-avatar [name]="pro.name" [photo]="pro.photo" [size]="32" /><b>{{ pro.name }}</b></div>
        }
      </div>
      <div class="agenda-body" [style.height.px]="timeSlots.length * rowHeight">
        <div class="agenda-horas">
          @for (slot of timeSlots; track slot) { <span [style.height.px]="rowHeight">{{ slot.endsWith(':00') ? formatTimeAMPM(slot) : '' }}</span> }
        </div>
        @for (pro of professionals.activeItems(); track pro.id) {
          <div class="agenda-col" [style.background-size]="'100% ' + rowHeight + 'px'">
            @for (appointment of appointmentsByPro().get(pro.id) ?? []; track appointment.id) {
              <button type="button" [class]="'agenda-cita estado-' + appointment.status"
                      [style.top.px]="topOffset(appointment)" [style.height.px]="blockHeight(appointment)" (click)="openDrawer(appointment)">
                <b>{{ formatTimeAMPM(appointment.time) }} · {{ appointment.service }}</b>
                <span>{{ appointment.clientName }}</span>
              </button>
            }
          </div>
        }
      </div>
    </div>
    <p class="mini">Haz clic en una cita para editarla o cambiar su estado.</p>

    <app-appointment-drawer [open]="drawerOpen()" [appointment]="selectedAppointment()" [initialDate]="selectedDate()" (close)="drawerOpen.set(false)" />
  `
})
export class AgendaViewComponent {
  protected readonly professionals = inject(ProfessionalsService);
  private readonly appointments = inject(AppointmentsService);

  protected readonly today = todayISO();
  protected readonly timeSlots = TIME_SLOTS;
  protected readonly rowHeight = ROW_HEIGHT_PX;
  protected readonly longDate = longDate;
  protected readonly formatTimeAMPM = formatTimeAMPM;

  protected readonly selectedDate = signal(this.today);
  protected readonly drawerOpen = signal(false);
  protected readonly selectedAppointment = signal<Appointment | null>(null);

  protected readonly dayAppointments = computed(() =>
    this.appointments.items().filter((item) => item.date === this.selectedDate() && item.status !== 'cancelada'));

  protected readonly appointmentsByPro = computed(() => {
    const map = new Map<string, Appointment[]>();
    for (const item of this.dayAppointments()) {
      const list = map.get(item.professionalId) ?? [];
      list.push(item);
      map.set(item.professionalId, list);
    }
    return map;
  });

  protected topOffset(appointment: Appointment): number {
    return ((toMinutes(appointment.time) - OPENING_MINUTE) / SLOT_STEP_MINUTES) * ROW_HEIGHT_PX + 1;
  }

  protected blockHeight(appointment: Appointment): number {
    return (ROW_HEIGHT_PX * appointment.duration) / SLOT_STEP_MINUTES - 3;
  }

  protected shiftDay(delta: number): void {
    this.selectedDate.update((date) => addDays(date, delta));
  }

  protected onDateChange(event: Event): void {
    const value = readEventValue(event);
    if (value) this.selectedDate.set(value);
  }

  protected openDrawer(appointment: Appointment | null): void {
    this.selectedAppointment.set(appointment);
    this.drawerOpen.set(true);
  }
}
