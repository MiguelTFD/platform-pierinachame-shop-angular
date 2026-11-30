import { Component, DestroyRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth.service';
import { addDays, formatTimeAMPM, longDate, todayISO } from '../../../core/dates';
import { normalizeTimeHHMM } from '../../../core/format';
import { TimeSlot, specialistFullName } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { SchedulesService, applySlotEvent } from '../../../core/schedules.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { AppointmentDrawerComponent } from '../drawers/appointment-drawer.component';

/** Daily live schedule view: view, batch-create, and block/unblock specialist time slots. */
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
        <button class="btn-sm btn-ghost" type="button" (click)="selectDate(today)">Hoy</button>
        <p>{{ longDate(selectedDate()) }} · {{ slots().length }} bloques</p>
      </div>
      <button class="btn-sm" type="button" (click)="drawerOpen.set(true)"><i class="fa-solid fa-plus"></i> Crear horarios</button>
    </div>

    @if (loading()) {
      <p class="mini">Cargando horarios…</p>
    } @else if (columns().length) {
      <div class="cards">
        @for (col of columns(); track col.id) {
          <article class="panel-box">
            <div class="cat-sub" style="margin-bottom:12px;">
              <span class="fila-avatar">
                <app-avatar [name]="col.name" [photo]="col.photo" [size]="34" />
                <b>{{ col.name }}</b>
              </span>
              <span class="mini">{{ col.slots.length }} bloques</span>
            </div>
            @for (slot of col.slots; track slot.id) {
              <div class="cita">
                <time>{{ formatTime(slot.startTime) }}<br><small>{{ formatTime(slot.endTime) }}</small></time>
                <div class="cita-txt">
                  <b>{{ slotStatusLabel(slot.status) }}</b>
                  <span>Bloque #{{ slot.id }}</span>
                </div>
                @if (slot.status === 'AVAILABLE') {
                  <button class="btn-sm btn-ghost" type="button" (click)="toggleBlock(slot)">Bloquear</button>
                } @else if (slot.status === 'BLOCKED') {
                  <button class="btn-sm" type="button" (click)="toggleBlock(slot)">Habilitar</button>
                } @else {
                  <span class="estado estado-confirmada">Reservado</span>
                }
              </div>
            } @empty {
              <p class="mini">Sin horarios publicados para este día.</p>
            }
          </article>
        }
      </div>
    } @else {
      <div class="empty">
        <i class="fa-regular fa-calendar"></i>
        <h2>Sin horarios este día</h2>
        <p>Usa “Crear horarios” para publicar bloques disponibles.</p>
      </div>
    }

    <app-appointment-drawer
      [open]="drawerOpen()"
      [initialDate]="selectedDate()"
      (created)="reload()"
      (close)="drawerOpen.set(false)" />
  `
})
export class AgendaViewComponent {
  protected readonly auth = inject(AuthService);
  protected readonly professionals = inject(ProfessionalsService);
  private readonly schedules = inject(SchedulesService);
  private readonly notifications = inject(NotificationsService);

  protected readonly today = todayISO();
  protected readonly longDate = longDate;
  protected readonly formatTime = (time: string) => formatTimeAMPM(normalizeTimeHHMM(time));

  protected readonly selectedDate = signal(this.today);
  protected readonly slots = signal<TimeSlot[]>([]);
  protected readonly loading = signal(false);
  protected readonly drawerOpen = signal(false);

  private unsubscribeStomp?: () => void;

  protected readonly columns = computed(() => {
    const grouped = new Map<string, TimeSlot[]>();
    for (const slot of this.slots()) {
      const list = grouped.get(slot.specialistId) ?? [];
      list.push(slot);
      grouped.set(slot.specialistId, list);
    }

    const activePros = this.auth.isAdmin()
      ? this.professionals.activeItems()
      : [this.auth.staffProfile()].filter((p): p is NonNullable<typeof p> => p !== null);

    const seen = new Set<string>();
    const result: { id: string; name: string; photo: string; slots: TimeSlot[] }[] = [];

    for (const pro of activePros) {
      seen.add(pro.id);
      result.push({
        id: pro.id,
        name: specialistFullName(pro),
        photo: this.professionals.avatarUrlOf(pro),
        slots: (grouped.get(pro.id) ?? []).sort((a, b) => a.startTime.localeCompare(b.startTime)),
      });
    }

    for (const [id, list] of grouped.entries()) {
      if (seen.has(id)) continue;
      result.push({
        id,
        name: list[0]?.specialistName ?? 'Especialista',
        photo: '',
        slots: [...list].sort((a, b) => a.startTime.localeCompare(b.startTime)),
      });
    }

    return result;
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => void this.reload());
    destroyRef.onDestroy(() => this.unsubscribeStomp?.());
  }

  protected slotStatusLabel(status: TimeSlot['status']): string {
    if (status === 'AVAILABLE') return 'Disponible';
    if (status === 'BLOCKED') return 'Bloqueado';
    return 'Ocupado';
  }

  protected shiftDay(delta: number): void {
    this.selectDate(addDays(this.selectedDate(), delta));
  }

  protected onDateChange(event: Event): void {
    const value = readEventValue(event);
    if (value) this.selectDate(value);
  }

  protected selectDate(date: string): void {
    this.selectedDate.set(date);
    void this.reload();
  }

  protected async reload(): Promise<void> {
    const date = this.selectedDate();
    const myId = this.auth.session()?.specialistId;

    this.loading.set(true);
    try {
      const list = this.auth.isAdmin() || !myId
        ? await this.schedules.loadSchedule({ date })
        : await this.schedules.loadSpecialistSchedule(myId, date);
      this.slots.set(list);
    } catch {
      this.slots.set([]);
    } finally {
      this.loading.set(false);
    }

    this.unsubscribeStomp?.();
    const topic = this.auth.isAdmin() || !myId
      ? `/topic/schedules/date/${date}`
      : `/topic/schedules/specialist/${myId}`;
    this.unsubscribeStomp = this.schedules.subscribeTopic(topic, (event) => {
      this.slots.update((current) =>
        applySlotEvent(current, event, { date, specialistId: this.auth.isAdmin() ? undefined : myId }));
    });
  }

  protected async toggleBlock(slot: TimeSlot): Promise<void> {
    const nextStatus = slot.status === 'AVAILABLE' ? 'BLOCKED' : 'AVAILABLE';
    try {
      const updated = await this.schedules.setSlotStatus(slot.id, nextStatus);
      this.slots.update((list) => list.map((item) => (item.id === slot.id ? updated : item)));
    } catch (error) {
      this.notifications.show('No se pudo actualizar el horario', getApiErrorMessage(error));
    }
  }
}
