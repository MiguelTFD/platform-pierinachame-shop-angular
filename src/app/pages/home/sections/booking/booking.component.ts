import {
  Component, DestroyRef, afterNextRender, computed, inject, signal,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { getApiErrorMessage } from '../../../../core/api-error';
import { AppointmentsService } from '../../../../core/appointments.service';
import { AuthService } from '../../../../core/auth.service';
import { ClientsService } from '../../../../core/clients.service';
import {
  dayName, formatTimeAMPM, fromISO, longDate, monthName, nextOpenDays, shortDate, time12HourCompact,
} from '../../../../core/dates';
import {
  appointmentStatusCssClass, appointmentStatusLabel, formatCurrency, normalizeTimeHHMM, paymentStatusLabel,
} from '../../../../core/format';
import { Appointment, TimeSlot, serviceCategoryLabel } from '../../../../core/models';
import { SchedulesService, applySlotEvent } from '../../../../core/schedules.service';
import { ServicesService } from '../../../../core/services.service';
import {
  NAME_PATTERN, PHONE_PATTERN, mobilePhoneValidator, notBlankValidator, readEventValue,
} from '../../../../core/validators';
import { MAPS_URL, STUDIO_ADDRESS, STUDIO_HOURS } from '../../../../data/site.data';
import { CatalogCardComponent } from '../../../../shared/catalog-card/catalog-card.component';
import { RevealDirective } from '../../../../shared/reveal.directive';

const VISIBLE_DAYS_COUNT = 12;
const ROW_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

type BookingStep = 1 | 2 | 3 | 4 | 5;

interface SeatRow {
  letter: string;
  specialistId: string;
  name: string;
  seats: (TimeSlot | null)[];
}

/* reserva como compra de cine: servicio → día → butaca (horario) → datos → confirmar uwu */
@Component({
  standalone: true,
  selector: 'app-booking',
  imports: [ReactiveFormsModule, RevealDirective, CatalogCardComponent],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.css'
})
export class BookingComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly appointments = inject(AppointmentsService);
  private readonly schedules = inject(SchedulesService);
  private readonly clientsService = inject(ClientsService);
  protected readonly auth = inject(AuthService);
  protected readonly servicesService = inject(ServicesService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly mapsUrl = MAPS_URL;
  protected readonly address = STUDIO_ADDRESS;
  protected readonly hours = STUDIO_HOURS;
  protected readonly days = nextOpenDays(VISIBLE_DAYS_COUNT);

  protected readonly steps: { id: BookingStep; label: string }[] = [
    { id: 1, label: 'Servicio' },
    { id: 2, label: 'Fecha' },
    { id: 3, label: 'Horario' },
    { id: 4, label: 'Tus datos' },
    { id: 5, label: 'Confirmar' },
  ];
  protected readonly step = signal<BookingStep>(1);
  protected readonly categoryFilter = signal('Todas');

  protected readonly authTab = signal<'register' | 'login'>('register');
  protected readonly selectedServiceId = signal<number | null>(null);
  protected readonly selectedDay = signal(this.days[0]);
  protected readonly selectedSlotId = signal<number | null>(null);
  protected readonly slots = signal<TimeSlot[]>([]);
  protected readonly loadingSlots = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitted = signal(false);
  protected readonly bookingError = signal('');

  protected readonly myAppointments = signal<Appointment[]>([]);
  protected readonly showMyAppointments = signal(false);
  protected readonly showEditProfile = signal(false);
  protected readonly profileMessage = signal('');

  protected readonly profileForm = this.fb.group({
    firstName: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    lastName: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    address: ['', [Validators.required, notBlankValidator]],
    phoneNumber: ['', [Validators.required, Validators.pattern(PHONE_PATTERN), mobilePhoneValidator]],
    documentType: [''],
    documentNumber: [''],
  });

  protected readonly registerForm = this.fb.group({
    firstName: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    lastName: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    address: ['', [Validators.required, notBlankValidator]],
    phoneNumber: ['', [Validators.required, Validators.pattern(PHONE_PATTERN), mobilePhoneValidator]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    notes: [''],
  });

  protected readonly loginForm = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    notes: [''],
  });

  protected readonly notesControl = this.fb.control('');

  protected readonly serviceGroups = computed(() => {
    const grouped = new Map<string, { id: number; name: string; price: number; durationMinutes: number }[]>();
    for (const service of this.servicesService.activeItems()) {
      const category = serviceCategoryLabel(service);
      const list = grouped.get(category) ?? [];
      list.push(service);
      grouped.set(category, list);
    }
    return [...grouped.entries()].map(([category, services]) => ({ category, services }));
  });

  protected readonly categories = computed(() =>
    ['Todas', ...this.serviceGroups().map((group) => group.category)]);

  protected readonly visibleServices = computed(() => {
    const filter = this.categoryFilter();
    return this.servicesService.activeItems().filter((service) =>
      filter === 'Todas' || serviceCategoryLabel(service) === filter);
  });

  protected readonly seatTimes = computed(() =>
    [...new Set(this.slots().map((slot) => normalizeTimeHHMM(slot.startTime)))].sort());

  protected readonly seatRows = computed<SeatRow[]>(() => {
    const times = this.seatTimes();
    const bySpecialist = new Map<string, TimeSlot[]>();
    for (const slot of this.slots()) {
      const list = bySpecialist.get(slot.specialistId) ?? [];
      list.push(slot);
      bySpecialist.set(slot.specialistId, list);
    }
    return [...bySpecialist.entries()].map(([specialistId, list], index) => ({
      letter: ROW_LETTERS[index % ROW_LETTERS.length],
      specialistId,
      name: list[0]?.specialistName ?? 'Especialista',
      seats: times.map((time) => list.find((slot) => normalizeTimeHHMM(slot.startTime) === time) ?? null),
    }));
  });

  protected readonly availableCount = computed(() =>
    this.slots().filter((slot) => slot.status === 'AVAILABLE').length);

  protected readonly specialistCount = computed(() =>
    new Set(this.slots().filter((slot) => slot.status === 'AVAILABLE').map((slot) => slot.specialistId)).size);

  protected readonly canContinue = computed(() => {
    switch (this.step()) {
      case 1: return this.selectedService() !== null;
      case 2: return true;
      case 3: return this.selectedSlot()?.status === 'AVAILABLE';
      default: return true;
    }
  });

  protected readonly selectedService = computed(() => {
    const id = this.selectedServiceId();
    return this.servicesService.activeItems().find((service) => service.id === id) ?? null;
  });

  protected readonly selectedSlot = computed(() => {
    const id = this.selectedSlotId();
    return this.slots().find((slot) => slot.id === id) ?? null;
  });

  protected readonly firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;
  protected readonly timeRange = (slot: TimeSlot) =>
    `${formatTimeAMPM(normalizeTimeHHMM(slot.startTime))} – ${formatTimeAMPM(normalizeTimeHHMM(slot.endTime))}`;
  protected readonly longDate = longDate;
  protected readonly dayName = dayName;
  protected readonly monthName = monthName;
  protected readonly shortDate = shortDate;
  protected readonly formatCurrency = formatCurrency;
  protected readonly formatTimeAMPM = formatTimeAMPM;
  protected readonly normalizeTime = normalizeTimeHHMM;
  protected readonly timeCompact = (time: string) => time12HourCompact(normalizeTimeHHMM(time));
  protected readonly statusLabel = appointmentStatusLabel;
  protected readonly statusCssClass = appointmentStatusCssClass;
  protected readonly paymentLabel = paymentStatusLabel;

  private unsubscribeStomp?: () => void;

  constructor() {
    afterNextRender(() => {
      void this.initialize();
    });

    this.destroyRef.onDestroy(() => {
      this.unsubscribeStomp?.();
    });
  }

  private async initialize(): Promise<void> {
    try {
      await this.servicesService.loadAll();
    } catch {
      this.bookingError.set('No se pudieron cargar los servicios. Verifica que la API esté activa.');
    }

    if (this.auth.isClient()) {
      await this.auth.loadMyClientProfile();
      await this.refreshMyAppointments();
    }

    await this.loadSlotsAndSubscribe();
  }

  protected reachable(target: BookingStep): boolean {
    if (target <= this.step()) return true;
    if (target >= 2 && !this.selectedService()) return false;
    if (target >= 4 && this.selectedSlot()?.status !== 'AVAILABLE') return false;
    if (target >= 5 && !this.dataReady()) return false;
    return true;
  }

  protected goTo(target: BookingStep): void {
    if (!this.reachable(target)) return;
    this.step.set(target);
    this.bookingError.set('');
    this.scrollToTop();
  }

  protected next(): void {
    const current = this.step();
    if (current === 1 && !this.selectedService()) {
      this.bookingError.set('Elige un servicio para continuar.');
      return;
    }
    if (current === 3 && this.selectedSlot()?.status !== 'AVAILABLE') {
      this.bookingError.set('Elige un horario disponible para continuar.');
      return;
    }
    if (current === 4 && !this.dataReady()) {
      (this.authTab() === 'register' ? this.registerForm : this.loginForm).markAllAsTouched();
      return;
    }
    if (current === 5) {
      void this.submit();
      return;
    }
    this.goTo((current + 1) as BookingStep);
  }

  protected back(): void {
    const current = this.step();
    if (current > 1) this.goTo((current - 1) as BookingStep);
  }

  protected onFormSubmit(event: Event): void {
    event.preventDefault();
    this.next();
  }

  protected async chooseService(id: number): Promise<void> {
    if (this.selectedServiceId() === id) return;
    this.selectedServiceId.set(id);
    this.selectedSlotId.set(null);
    this.bookingError.set('');
    await this.loadSlotsAndSubscribe();
  }

  protected retryServices(): void {
    this.bookingError.set('');
    void this.initialize();
  }

  private dataReady(): boolean {
    if (this.auth.isClient()) return true;
    return this.authTab() === 'register' ? this.registerForm.valid : this.loginForm.valid;
  }

  private scrollToTop(): void {
    if (typeof document === 'undefined') return;
    document.getElementById('reservar-pasos')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected dayNumber(iso: string): number {
    return fromISO(iso).getDate();
  }

  protected async selectDay(iso: string): Promise<void> {
    this.selectedDay.set(iso);
    this.selectedSlotId.set(null);
    await this.loadSlotsAndSubscribe();
  }

  protected selectSlot(slot: TimeSlot): void {
    if (slot.status === 'AVAILABLE') {
      this.selectedSlotId.set(slot.id);
      this.bookingError.set('');
    }
  }

  protected sanitizePhone(event: Event): void {
    const value = readEventValue(event);
    const clean = value.replace(/[^0-9]/g, '').slice(0, 9);
    if (clean !== value) this.registerForm.controls.phoneNumber.setValue(clean);
  }

  protected logoutClient(): void {
    this.auth.logout('');
    this.myAppointments.set([]);
    this.showMyAppointments.set(false);
    this.showEditProfile.set(false);
  }

  protected toggleEditProfile(): void {
    const next = !this.showEditProfile();
    this.showEditProfile.set(next);
    this.profileMessage.set('');
    if (!next) return;
    const profile = this.auth.clientProfile();
    if (profile) {
      this.profileForm.reset({
        firstName: profile.firstName ?? '',
        lastName: profile.lastName ?? '',
        address: profile.address ?? '',
        phoneNumber: profile.phoneNumber ?? '',
        documentType: profile.documentType ?? '',
        documentNumber: profile.documentNumber ?? '',
      });
    }
  }

  protected async saveClientProfile(): Promise<void> {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const v = this.profileForm.getRawValue();
    this.profileMessage.set('');
    try {
      const updated = await this.clientsService.updateMe({
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        address: v.address.trim(),
        phoneNumber: v.phoneNumber,
        ...(v.documentType.trim() ? { documentType: v.documentType.trim() } : {}),
        ...(v.documentNumber.trim() ? { documentNumber: v.documentNumber.trim() } : {}),
      });
      this.auth.clientProfile.set(updated);
      this.profileMessage.set('Tus datos se actualizaron.');
      this.showEditProfile.set(false);
    } catch (error) {
      this.profileMessage.set(getApiErrorMessage(error, 'No se pudo actualizar tu perfil.'));
    }
  }

  protected async refreshMyAppointments(): Promise<void> {
    if (!this.auth.isClient()) return;
    try {
      this.myAppointments.set(await this.appointments.loadMyAppointments());
    } catch {
      // ignore non-fatal history load error
    }
  }

  protected async cancelMyAppointment(appointment: Appointment): Promise<void> {
    if (!window.confirm(`¿Cancelar tu cita de ${appointment.serviceName}?`)) return;
    try {
      await this.appointments.cancelMyAppointment(appointment.id);
      await this.refreshMyAppointments();
      await this.loadSlotsAndSubscribe();
    } catch (error) {
      this.bookingError.set(getApiErrorMessage(error, 'No se pudo cancelar la cita.'));
    }
  }

  protected async submit(): Promise<void> {
    this.submitted.set(true);
    this.bookingError.set('');

    const serviceId = this.selectedServiceId();
    const slotId = this.selectedSlotId();

    if (!serviceId || !slotId) {
      this.bookingError.set('Elige un servicio y un horario disponible.');
      return;
    }

    let notes = '';

    if (this.auth.isClient()) {
      notes = this.notesControl.value.trim();
    } else if (this.authTab() === 'register') {
      if (this.registerForm.invalid) {
        this.registerForm.markAllAsTouched();
        this.step.set(4);
        return;
      }
      notes = this.registerForm.controls.notes.value.trim();
    } else {
      if (this.loginForm.invalid) {
        this.loginForm.markAllAsTouched();
        this.step.set(4);
        return;
      }
      notes = this.loginForm.controls.notes.value.trim();
    }

    this.submitting.set(true);
    try {
      if (!this.auth.isClient()) {
        if (this.authTab() === 'register') {
          const v = this.registerForm.getRawValue();
          await this.auth.registerClient({
            firstName: v.firstName.trim(),
            lastName: v.lastName.trim(),
            address: v.address.trim(),
            phoneNumber: v.phoneNumber,
            email: v.email.trim(),
            password: v.password,
          });
        } else {
          const v = this.loginForm.getRawValue();
          await this.auth.loginClient(v.email.trim(), v.password, true);
        }
      }

      await this.appointments.create({
        serviceId,
        timeSlotId: slotId,
        ...(notes ? { notes } : {}),
      });

      await this.router.navigateByUrl('/confirmacion');
    } catch (error) {
      this.bookingError.set(getApiErrorMessage(error, 'No se pudo enviar la solicitud de cita.'));
      if (this.selectedSlot()?.status !== 'AVAILABLE') {
        this.selectedSlotId.set(null);
        this.step.set(3);
      }
    } finally {
      this.submitting.set(false);
    }
  }

  private async loadSlotsAndSubscribe(): Promise<void> {
    const date = this.selectedDay();
    const serviceId = this.selectedServiceId() ?? undefined;

    this.loadingSlots.set(true);
    try {
      const list = await this.schedules.loadSchedule({ date, serviceId });
      this.slots.set(list);
      const chosen = this.selectedSlotId();
      if (chosen !== null && !list.some((slot) => slot.id === chosen && slot.status === 'AVAILABLE')) {
        this.selectedSlotId.set(null);
      }
    } catch {
      this.slots.set([]);
    } finally {
      this.loadingSlots.set(false);
    }

    this.unsubscribeStomp?.();
    this.unsubscribeStomp = this.schedules.subscribeTopic(`/topic/schedules/date/${date}`, (event) => {
      this.slots.update((current) => applySlotEvent(current, event, { date }));
      const chosen = this.selectedSlotId();
      if (chosen === event.slotId && event.status !== 'AVAILABLE') {
        this.selectedSlotId.set(null);
        this.bookingError.set('Ese horario acaba de ocuparse en vivo. Elige otro, por favor.');
        if (this.step() > 3) this.step.set(3);
      }
    });
  }
}
