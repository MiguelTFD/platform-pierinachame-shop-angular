import { Component, computed, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AppointmentsService } from '../../../../core/appointments.service';
import {
  CLOSING_MINUTE, TIME_SLOTS, currentTime, dayName, formatTimeAMPM, fromISO, longDate,
  monthName, nextOpenDays, time12HourCompact, toMinutes, todayISO,
} from '../../../../core/dates';
import { BookingMode, CONSULTATION_SERVICE, Professional } from '../../../../core/models';
import { ProfessionalsService } from '../../../../core/professionals.service';
import { ServicesService } from '../../../../core/services.service';
import {
  NAME_PATTERN, PHONE_PATTERN, mobilePhoneValidator, notBlankValidator, readEventValue,
} from '../../../../core/validators';
import { MAPS_URL, STUDIO_ADDRESS, STUDIO_HOURS } from '../../../../data/site.data';
import { RevealDirective } from '../../../../shared/reveal.directive';

type SlotStatus = 'free' | 'occupied' | 'past';

interface TimeSlotItem {
  time: string;
  label: string;
  status: SlotStatus;
}

const VISIBLE_DAYS_COUNT = 12;
const DEFAULT_CONSULTATION_DURATION_MIN = 60;

/**
 * Cinema-style booking form:
 * 1) day  2) available time slot (occupied slots are disabled).
 * Specialists are assigned automatically and fairly across available staff.
 */
@Component({
  standalone: true,
  selector: 'app-booking',
  imports: [ReactiveFormsModule, RevealDirective],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.css'
})
export class BookingComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly appointments = inject(AppointmentsService);
  private readonly professionals = inject(ProfessionalsService);
  private readonly servicesService = inject(ServicesService);
  private readonly router = inject(Router);

  protected readonly mapsUrl = MAPS_URL;
  protected readonly address = STUDIO_ADDRESS;
  protected readonly hours = STUDIO_HOURS;
  protected readonly consultationService = CONSULTATION_SERVICE;
  protected readonly days = nextOpenDays(VISIBLE_DAYS_COUNT);

  protected readonly mode = signal<BookingMode>('Cita para un servicio');
  protected readonly selectedService = signal(CONSULTATION_SERVICE);
  protected readonly selectedDay = signal(this.days[0]);
  protected readonly selectedTime = signal('');
  protected readonly submitted = signal(false);
  protected readonly bookingError = signal('');

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    phone: ['', [Validators.required, Validators.pattern(PHONE_PATTERN), mobilePhoneValidator]]
  });

  protected readonly serviceGroups = computed(() => {
    const grouped = new Map<string, string[]>();
    this.servicesService.activeItems().forEach((service) =>
      grouped.set(service.category, [...(grouped.get(service.category) ?? []), service.name]));
    return [...grouped.entries()].map(([category, services]) => ({ category, services }));
  });

  private readonly chosenServiceItem = computed(() => this.servicesService.findByName(this.selectedService()));
  protected readonly duration = computed(() => this.chosenServiceItem()?.duration ?? DEFAULT_CONSULTATION_DURATION_MIN);

  protected readonly candidates = computed<Professional[]>(() =>
    this.professionals.byCategory(this.chosenServiceItem()?.category ?? ''));

  protected readonly timePeriods = computed(() => {
    const day = this.selectedDay();
    const duration = this.duration();
    const now = day === todayISO() ? currentTime() : '';
    const candidates = this.candidates();
    this.appointments.items();

    const slots: TimeSlotItem[] = TIME_SLOTS.map((time) => {
      let status: SlotStatus = 'free';
      if (now && time <= now) status = 'past';
      else if (toMinutes(time) + duration > CLOSING_MINUTE || !this.appointments.hasAvailable(candidates, day, time, duration)) {
        status = 'occupied';
      }
      return { time, label: time12HourCompact(time), status };
    });

    return [
      { label: 'Mañana', slots: slots.filter((slot) => slot.time < '12:00') },
      { label: 'Tarde', slots: slots.filter((slot) => slot.time >= '12:00' && slot.time < '18:00') },
      { label: 'Noche', slots: slots.filter((slot) => slot.time >= '18:00') }
    ];
  });

  protected readonly hasAvailableSlots = computed(() =>
    this.timePeriods().some((period) => period.slots.some((slot) => slot.status === 'free')));

  protected readonly summary = computed(() => {
    if (!this.selectedTime()) return '';
    const label = this.selectedService() === CONSULTATION_SERVICE ? 'Asesoría' : this.selectedService();
    return `${label} · ${longDate(this.selectedDay())} · ${formatTimeAMPM(this.selectedTime())}`;
  });

  protected readonly dayName = dayName;
  protected readonly monthName = monthName;

  constructor() {
    effect(() => {
      const time = this.selectedTime();
      if (!time) return;
      const stillFree = this.timePeriods().some((period) =>
        period.slots.some((slot) => slot.time === time && slot.status === 'free'));
      if (!stillFree) this.selectedTime.set('');
    });
  }

  protected dayNumber(iso: string): number {
    return fromISO(iso).getDate();
  }

  protected selectService(event: Event): void {
    this.selectedService.set(readEventValue(event));
  }

  protected selectDay(iso: string): void {
    this.selectedDay.set(iso);
  }

  protected selectSlot(slot: TimeSlotItem): void {
    if (slot.status === 'free') this.selectedTime.set(slot.time);
  }

  protected sanitizeName(event: Event): void {
    const value = readEventValue(event);
    const clean = value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ\s]/g, '');
    if (clean !== value) this.form.controls.name.setValue(clean);
  }

  protected sanitizePhone(event: Event): void {
    const value = readEventValue(event);
    const clean = value.replace(/[^0-9]/g, '').slice(0, 9);
    if (clean !== value) this.form.controls.phone.setValue(clean);
  }

  protected fieldError(field: 'name' | 'phone'): string {
    const control = this.form.controls[field];
    if (!control.errors || !(control.touched || this.submitted())) return '';
    if (control.errors['required'] || control.errors['blank']) {
      return field === 'name' ? 'Escribe tu nombre.' : 'Escribe tu WhatsApp.';
    }
    if (control.errors['pattern']) {
      return field === 'name' ? 'Solo se permiten letras.' : 'Debe tener exactamente 9 números.';
    }
    return control.errors['phone'] ?? '';
  }

  protected submit(): void {
    this.submitted.set(true);
    this.bookingError.set('');
    if (this.form.invalid || !this.selectedTime()) {
      this.form.markAllAsTouched();
      return;
    }

    const duration = this.duration();
    const professional = this.appointments.assignFairly(
      this.candidates(),
      this.selectedDay(),
      this.selectedTime(),
      duration,
    );
    if (!professional) {
      this.bookingError.set('Ese horario acaba de ocuparse. Elige otro, por favor.');
      this.selectedTime.set('');
      return;
    }

    const values = this.form.getRawValue();
    const serviceItem = this.chosenServiceItem();
    const appointment = this.appointments.create({
      mode: this.mode(),
      clientName: values.name.trim(),
      phone: values.phone,
      service: this.selectedService(),
      category: serviceItem?.category ?? '',
      professionalId: professional.id,
      date: this.selectedDay(),
      time: this.selectedTime(),
      duration,
      price: serviceItem?.price ?? 0,
      status: 'pendiente',
      payment: null,
      source: 'web'
    });
    this.appointments.rememberLast(appointment.id);
    this.router.navigateByUrl('/confirmacion');
  }
}
