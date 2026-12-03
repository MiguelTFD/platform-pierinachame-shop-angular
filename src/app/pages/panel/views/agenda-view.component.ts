import { Component, DestroyRef, HostListener, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { AppointmentsService } from '../../../core/appointments.service';
import { AuthService } from '../../../core/auth.service';
import { addDays, currentTime, formatTimeAMPM, longDate, toMinutes, todayISO } from '../../../core/dates';
import { appointmentStatusCssClass, appointmentStatusLabel, normalizeTimeHHMM } from '../../../core/format';
import { Appointment, SpecialistProfile, TimeSlot, specialistFullName } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { SchedulesService, applySlotEvent } from '../../../core/schedules.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { AppointmentDrawerComponent } from '../drawers/appointment-drawer.component';

type RowKind = 'booked' | 'free' | 'blocked';
type RowFilter = 'all' | 'booked' | 'free';

interface ScheduleRow {
  slot: TimeSlot;
  kind: RowKind;
  start: string;
  end: string;
  appointment?: Appointment;
}

interface StatusBadge {
  text: string;
  tone: 'ok' | 'busy' | 'off' | 'gold';
}

interface SpecialistCard {
  id: string;
  name: string;
  specialty: string;
  photo: string;
  isOwner: boolean;
  rows: ScheduleRow[];
  booked: ScheduleRow[];
  freeCount: number;
  next?: ScheduleRow;
  status: StatusBadge;
}

/* tarjetas por especialista + pop-up con sus horarios uwu */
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
      </div>
      <button class="btn-sm" type="button" (click)="openDrawer()"><i class="fa-solid fa-plus"></i> Crear horarios</button>
    </div>

    <div class="ha-head">
      <div>
        <p class="ha-eyebrow">{{ selectedDate() === today ? 'Hoy' : 'Agenda del día' }}</p>
        <h2 class="ha-title">{{ dayTitle() }}</h2>
      </div>
      <dl class="ha-stats">
        <div><dt>Especialistas</dt><dd>{{ workingCount() }}</dd></div>
        <div><dt>Citas</dt><dd>{{ totalBooked() }}</dd></div>
        <div><dt>Horarios libres</dt><dd>{{ totalFree() }}</dd></div>
      </dl>
    </div>

    @if (specialties().length > 2) {
      <div class="ha-filtros" role="tablist" aria-label="Filtrar por especialidad">
        @for (item of specialties(); track item) {
          <button type="button" role="tab" class="chip-filtro" [class.on]="specialtyFilter() === item"
                  [attr.aria-selected]="specialtyFilter() === item" (click)="specialtyFilter.set(item)">{{ item }}</button>
        }
      </div>
    }

    @if (loading()) {
      <p class="mini">Cargando horarios…</p>
    } @else {
      <div class="ha-grid">
        @for (card of visibleCards(); track card.id; let i = $index) {
          <article class="ha-card" [class.ha-card--admin]="card.isOwner" [style.animation-delay.ms]="i * 60">
            <div class="ha-card__top">
              <app-avatar [name]="card.name" [photo]="card.photo" [size]="58" />
              <div class="ha-card__who">
                <h3>{{ card.name }}</h3>
                <p>{{ card.specialty }}</p>
                <span [class]="'ha-pill ha-pill--' + card.status.tone">{{ card.status.text }}</span>
              </div>
            </div>

            @if (card.isOwner) {
              <div class="ha-card__empty">
                <i class="fa-solid fa-shield-halved"></i>
                <p>Gestiona el estudio y a su equipo.<br>{{ card.booked.length ? 'Tiene citas asignadas hoy.' : 'No tiene citas asignadas.' }}</p>
              </div>
              <button class="btn-sm ha-btn" type="button" (click)="openCard(card)"><i class="fa-regular fa-clock"></i> Ver citas</button>
            } @else {
              <div>
                <p class="ha-label">Citas del día</p>
                @if (card.booked.length) {
                  <ul class="ha-appts">
                    @for (row of card.booked.slice(0, 3); track row.slot.id) {
                      <li class="ha-appt" [class.is-next]="row === card.next">
                        <span class="ha-appt__time">{{ formatTime(row.start) }}</span>
                        <div class="ha-appt__info">
                          <b>{{ row.appointment?.clientFullName || 'Reservado' }}</b>
                          <span>{{ row.appointment?.serviceName || 'Cita reservada' }}</span>
                        </div>
                        @if (row === card.next) { <em>Siguiente</em> }
                      </li>
                    }
                  </ul>
                  @if (card.booked.length > 3) {
                    <p class="ha-more">y {{ card.booked.length - 3 }} {{ card.booked.length - 3 === 1 ? 'cita' : 'citas' }} más</p>
                  }
                } @else {
                  <p class="ha-none">{{ card.rows.length ? 'No tiene citas reservadas este día.' : 'Sin horarios publicados para este día.' }}</p>
                }
              </div>
              <div class="ha-nums">
                <div><b>{{ card.booked.length }}</b><span>{{ card.booked.length === 1 ? 'Cita reservada' : 'Citas reservadas' }}</span></div>
                <div><b>{{ card.freeCount }}</b><span>{{ card.freeCount === 1 ? 'Horario libre' : 'Horarios libres' }}</span></div>
              </div>
              <button class="btn-sm ha-btn" type="button" (click)="openCard(card)"><i class="fa-regular fa-eye"></i> Ver horarios</button>
            }
          </article>
        } @empty {
          <div class="empty">
            <i class="fa-regular fa-calendar"></i>
            <h2>Sin horarios este día</h2>
            <p>Usa “Crear horarios” para publicar bloques disponibles.</p>
          </div>
        }
      </div>
    }

    @if (activeCard(); as card) {
      <div class="ha-modal">
        <div class="ha-modal__bg" (click)="closeCard()"></div>
        <div class="ha-modal__box" role="dialog" aria-modal="true" aria-labelledby="ha-modal-title">
          <header class="ha-modal__head">
            <app-avatar [name]="card.name" [photo]="card.photo" [size]="62" />
            <div>
              <p class="ha-eyebrow">{{ dayTitle() }}</p>
              <h3 id="ha-modal-title">{{ card.name }}</h3>
              <p class="ha-modal__sub">{{ card.specialty }}</p>
            </div>
            <button class="icon-btn ha-modal__x" type="button" aria-label="Cerrar" (click)="closeCard()"><i class="fa-solid fa-xmark"></i></button>
          </header>

          <div class="ha-modal__pills">
            <span [class]="'ha-pill ha-pill--' + card.status.tone">{{ card.status.text }}</span>
            <span class="ha-pill ha-pill--busy">{{ card.booked.length }} {{ card.booked.length === 1 ? 'cita reservada' : 'citas reservadas' }}</span>
            @if (!card.isOwner) {
              <span class="ha-pill ha-pill--ok">{{ card.freeCount }} {{ card.freeCount === 1 ? 'horario libre' : 'horarios libres' }}</span>
            }
          </div>

          @if (!card.isOwner) {
            <div class="ha-seg" role="tablist" aria-label="Filtrar horarios">
              @for (option of rowFilters; track option.id) {
                <button type="button" role="tab" [class.on]="rowFilter() === option.id"
                        [attr.aria-selected]="rowFilter() === option.id" (click)="rowFilter.set(option.id)">{{ option.label }}</button>
              }
            </div>
          }

          <div class="ha-table">
            <table>
              <thead>
                <tr><th>Especialidad</th><th>Rango de horario</th><th>Clienta</th><th class="ha-r">Estado</th></tr>
              </thead>
              <tbody>
                @for (row of activeRows(); track row.slot.id) {
                  <tr [class]="'is-' + row.kind">
                    <td>
                      <div class="ha-svc"><span class="ha-svc__mark"></span>
                        <div>
                          {{ row.kind === 'booked' ? (row.appointment?.serviceName || 'Cita reservada') : row.kind === 'free' ? 'Sin cita' : 'Bloqueado' }}
                          <small>{{ card.specialty }}</small>
                        </div>
                      </div>
                    </td>
                    <td><div class="ha-range">{{ timeRange(row.start, row.end) }}<small>Duración: {{ duration(row.start, row.end) }}</small></div></td>
                    <td>
                      @if (row.kind === 'booked') {
                        @if (row.appointment) {
                          <div class="ha-client"><app-avatar [name]="row.appointment.clientFullName" [size]="30" />{{ row.appointment.clientFullName }}</div>
                        } @else {
                          <span class="ha-free">Reservado</span>
                        }
                      } @else if (row.kind === 'free') {
                        <span class="ha-free">Libre para reservar</span>
                      } @else {
                        <span class="ha-free">No disponible</span>
                      }
                    </td>
                    <td class="ha-r">
                      @if (row.kind === 'booked') {
                        @if (row.appointment) {
                          <span [class]="'tag ' + statusClass(row.appointment)">{{ statusLabel(row.appointment) }}</span>
                        } @else {
                          <span class="ha-pill ha-pill--busy">Reservado</span>
                        }
                      } @else if (row.kind === 'free') {
                        <button class="ha-act" type="button" (click)="toggleBlock(row.slot)"><i class="fa-solid fa-lock"></i> Bloquear</button>
                      } @else {
                        <button class="ha-act" type="button" (click)="toggleBlock(row.slot)"><i class="fa-solid fa-lock-open"></i> Habilitar</button>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr class="ha-empty-row"><td colspan="4">
                    {{ card.isOwner ? card.name.split(' ')[0] + ' no tiene citas asignadas para este día.' : 'No hay horarios en esta vista.' }}
                  </td></tr>
                }
              </tbody>
            </table>
          </div>

          <footer class="ha-modal__foot">
            <p>{{ card.isOwner ? 'Si le asignas una cita, aparecerá aquí.' : 'Cada fila es un horario del día: si tiene clienta, ya está reservado.' }}</p>
            <div>
              <button class="btn-sm btn-ghost" type="button" (click)="closeCard()">Cerrar</button>
              <button class="btn-sm" type="button" (click)="openDrawer()"><i class="fa-solid fa-plus"></i> Crear horarios</button>
            </div>
          </footer>
        </div>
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
  private readonly appointments = inject(AppointmentsService);
  private readonly notifications = inject(NotificationsService);

  protected readonly today = todayISO();
  protected readonly rowFilters: { id: RowFilter; label: string }[] = [
    { id: 'all', label: 'Todos' }, { id: 'booked', label: 'Citas' }, { id: 'free', label: 'Libres' },
  ];

  protected readonly selectedDate = signal(this.today);
  protected readonly slots = signal<TimeSlot[]>([]);
  protected readonly dayAppointments = signal<Appointment[]>([]);
  protected readonly loading = signal(false);
  protected readonly drawerOpen = signal(false);
  protected readonly specialtyFilter = signal('Todas');
  protected readonly rowFilter = signal<RowFilter>('all');
  protected readonly activeCardId = signal<string | null>(null);

  private unsubscribeStomp?: () => void;

  protected readonly dayTitle = computed(() => {
    const text = longDate(this.selectedDate());
    return text.charAt(0).toUpperCase() + text.slice(1);
  });

  private readonly appointmentsBySlot = computed(() => {
    const map = new Map<number, Appointment>();
    for (const appointment of this.dayAppointments()) {
      if (appointment.status !== 'CANCELLED') map.set(appointment.timeSlotId, appointment);
    }
    return map;
  });

  protected readonly cards = computed<SpecialistCard[]>(() => {
    const grouped = new Map<string, TimeSlot[]>();
    for (const slot of this.slots()) {
      const list = grouped.get(slot.specialistId) ?? [];
      list.push(slot);
      grouped.set(slot.specialistId, list);
    }

    const isAdmin = this.auth.isAdmin();
    const profiles = isAdmin
      ? this.professionals.activeItems()
      : [this.auth.staffProfile()].filter((p): p is SpecialistProfile => p !== null);

    const seen = new Set<string>();
    const result: SpecialistCard[] = [];

    for (const pro of profiles) {
      seen.add(pro.id);
      result.push(this.buildCard(pro.id, specialistFullName(pro), pro.specialty, this.professionals.avatarUrlOf(pro),
        this.isOwnerProfile(pro), grouped.get(pro.id) ?? []));
    }

    for (const [id, list] of grouped.entries()) {
      if (seen.has(id)) continue;
      result.push(this.buildCard(id, list[0]?.specialistName ?? 'Especialista', 'Especialista', '', false, list));
    }

    if (isAdmin && !result.some((card) => card.isOwner)) {
      const owner = this.auth.staffProfile();
      result.push(this.buildCard(owner?.id ?? 'owner', this.auth.displayName() || 'Pierina Chame', 'Dueña · Administradora',
        this.professionals.avatarUrlOf(owner), true, []));
    }

    return result.sort((a, b) => Number(b.isOwner) - Number(a.isOwner));
  });

  protected readonly specialties = computed(() =>
    ['Todas', ...new Set(this.cards().filter((card) => !card.isOwner && card.specialty).map((card) => card.specialty))]);

  protected readonly visibleCards = computed(() => {
    const filter = this.specialtyFilter();
    return filter === 'Todas'
      ? this.cards()
      : this.cards().filter((card) => !card.isOwner && card.specialty === filter);
  });

  protected readonly workingCount = computed(() => this.cards().filter((card) => !card.isOwner && card.rows.length).length);
  protected readonly totalBooked = computed(() => this.cards().reduce((sum, card) => sum + card.booked.length, 0));
  protected readonly totalFree = computed(() => this.cards().reduce((sum, card) => sum + card.freeCount, 0));

  protected readonly activeCard = computed(() => {
    const id = this.activeCardId();
    return id ? this.cards().find((card) => card.id === id) ?? null : null;
  });

  protected readonly activeRows = computed(() => {
    const card = this.activeCard();
    if (!card) return [];
    if (card.isOwner) return card.booked;
    const filter = this.rowFilter();
    return filter === 'all' ? card.rows : card.rows.filter((row) => row.kind === filter);
  });

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => void this.reload());
    destroyRef.onDestroy(() => {
      this.unsubscribeStomp?.();
      this.unlockScroll();
    });
  }

  protected formatTime(time: string): string {
    return formatTimeAMPM(time);
  }

  protected timeRange(start: string, end: string): string {
    const sameHalf = (toMinutes(start) < 720) === (toMinutes(end) < 720);
    const from = sameHalf ? formatTimeAMPM(start).replace(/ [ap]\. m\.$/, '') : formatTimeAMPM(start);
    return `${from} – ${formatTimeAMPM(end)}`;
  }

  protected duration(start: string, end: string): string {
    const total = toMinutes(end) - toMinutes(start);
    const hours = Math.floor(total / 60);
    const mins = total % 60;
    return hours && mins ? `${hours} h ${mins} min` : hours ? `${hours} h` : `${mins} min`;
  }

  protected statusLabel(appointment: Appointment): string {
    return appointmentStatusLabel(appointment.status);
  }

  protected statusClass(appointment: Appointment): string {
    return appointmentStatusCssClass(appointment.status);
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

  protected openCard(card: SpecialistCard): void {
    this.rowFilter.set('all');
    this.activeCardId.set(card.id);
    if (typeof document !== 'undefined') document.body.style.overflow = 'hidden';
  }

  @HostListener('window:keydown.escape')
  protected closeCard(): void {
    this.activeCardId.set(null);
    this.unlockScroll();
  }

  protected openDrawer(): void {
    this.closeCard();
    this.drawerOpen.set(true);
  }

  protected async reload(): Promise<void> {
    const date = this.selectedDate();
    const myId = this.auth.session()?.specialistId;
    const isAdmin = this.auth.isAdmin();

    this.loading.set(true);
    const [slotsResult, appointmentsResult] = await Promise.allSettled([
      isAdmin || !myId ? this.schedules.loadSchedule({ date }) : this.schedules.loadSpecialistSchedule(myId, date),
      this.appointments.fetchDayAppointments(date, !isAdmin),
    ]);
    this.slots.set(slotsResult.status === 'fulfilled' ? slotsResult.value : []);
    this.dayAppointments.set(appointmentsResult.status === 'fulfilled' ? appointmentsResult.value : []);
    this.loading.set(false);

    this.unsubscribeStomp?.();
    const topic = isAdmin || !myId ? `/topic/schedules/date/${date}` : `/topic/schedules/specialist/${myId}`;
    this.unsubscribeStomp = this.schedules.subscribeTopic(topic, (event) => {
      this.slots.update((current) =>
        applySlotEvent(current, event, { date, specialistId: isAdmin ? undefined : myId }));
      if (event.status === 'BOOKED') void this.refreshAppointments(date);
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

  private async refreshAppointments(date: string): Promise<void> {
    try {
      const list = await this.appointments.fetchDayAppointments(date, !this.auth.isAdmin());
      if (date === this.selectedDate()) this.dayAppointments.set(list);
    } catch {
      /* si falla, se queda con lo que ya tenía (｡•́︿•̀｡) */
    }
  }

  private isOwnerProfile(pro: SpecialistProfile): boolean {
    const hasAdminRole = (pro.roles ?? []).some((role) => /admin/i.test(role));
    return hasAdminRole || (this.auth.isAdmin() && pro.id === this.auth.session()?.specialistId);
  }

  private buildCard(id: string, name: string, specialty: string, photo: string, isOwner: boolean, slots: TimeSlot[]): SpecialistCard {
    const bySlot = this.appointmentsBySlot();
    const rows: ScheduleRow[] = [...slots]
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .map((slot) => ({
        slot,
        kind: slot.status === 'BOOKED' ? 'booked' : slot.status === 'BLOCKED' ? 'blocked' : 'free',
        start: normalizeTimeHHMM(slot.startTime),
        end: normalizeTimeHHMM(slot.endTime),
        appointment: bySlot.get(slot.id),
      }));

    const booked = rows.filter((row) => row.kind === 'booked');
    const isToday = this.selectedDate() === this.today;
    const now = toMinutes(currentTime());
    const next = booked.find((row) => !isToday || toMinutes(row.end) > now);
    const inProgress = isToday && booked.some((row) => toMinutes(row.start) <= now && now < toMinutes(row.end));

    let status: StatusBadge = { text: 'Disponible', tone: 'ok' };
    if (isOwner) status = { text: 'Administradora', tone: 'gold' };
    else if (!rows.length) status = { text: 'Sin horarios', tone: 'off' };
    else if (inProgress) status = { text: 'En cita', tone: 'busy' };

    return {
      id, name, photo, isOwner, rows, booked, next, status,
      specialty: isOwner ? 'Dueña · Administradora' : specialty || 'Especialista',
      freeCount: rows.filter((row) => row.kind === 'free').length,
    };
  }

  private unlockScroll(): void {
    if (typeof document !== 'undefined') document.body.style.overflow = '';
  }
}
