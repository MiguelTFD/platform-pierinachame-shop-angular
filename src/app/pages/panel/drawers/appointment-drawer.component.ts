import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AppointmentsService } from '../../../core/appointments.service';
import { TIME_SLOTS, formatTimeAMPM, todayISO } from '../../../core/dates';
import { formatCurrency } from '../../../core/format';
import {
  APPOINTMENT_STATUSES, Appointment, AppointmentStatus, CONSULTATION_SERVICE,
} from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { ServicesService } from '../../../core/services.service';
import { PERU_MOBILE_PATTERN, notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

const DEFAULT_DURATION_MIN = 60;

/** Create or edit an appointment from the panel (shared by Agenda and Appointments views). */
@Component({
  standalone: true,
  selector: 'app-appointment-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" [title]="appointment ? 'Editar cita' : 'Nueva cita'" formId="appointment-form" (close)="close.emit()">
      <form id="appointment-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        @if (appointment) { <p class="code">Código: <b>{{ appointment.id }}</b> · pedida desde {{ appointment.source === 'web' ? 'la web' : 'el panel' }}</p> }
        <div class="row2">
          <div class="f">
            <label for="c-name">Clienta</label>
            <input id="c-name" formControlName="clientName" required maxlength="60" placeholder="Nombre y apellido">
          </div>
          <div class="f">
            <label for="c-phone">Celular</label>
            <input id="c-phone" formControlName="phone" required pattern="9[0-9]{8}" maxlength="9" inputmode="numeric" placeholder="9XXXXXXXX">
          </div>
        </div>
        <div class="f">
          <label for="c-service">Servicio</label>
          <select id="c-service" formControlName="service" required>
            <option value="">Elige un servicio</option>
            <option [value]="consultationService">Evaluación / asesoría</option>
            @if (legacyService(); as legacy) {
              <option [value]="legacy">{{ legacy }} (inactivo)</option>
            }
            @for (item of services.activeItems(); track item.id) {
              <option [value]="item.name">{{ item.name }} · {{ item.duration }} min · {{ formatCurrency(item.price) }}</option>
            }
          </select>
        </div>
        <div class="f">
          <label for="c-pro">Profesional</label>
          <select id="c-pro" formControlName="professionalId" required>
            <option value="">Elige una profesional</option>
            @for (pro of candidates(); track pro.id) {
              <option [value]="pro.id">{{ pro.name }} ({{ pro.specialty }})</option>
            }
          </select>
        </div>
        <div class="row2">
          <div class="f">
            <label for="c-date">Día</label>
            <input id="c-date" type="date" formControlName="date" required>
          </div>
          <div class="f">
            <label for="c-time">Hora</label>
            <select id="c-time" formControlName="time" required>
              <option value="">Elige</option>
              @for (slot of availableSlots(); track slot) {
                <option [value]="slot">{{ formatTimeAMPM(slot) }}</option>
              }
            </select>
          </div>
        </div>
        @if (form.controls.professionalId.value && form.controls.date.value && !availableSlots().length) {
          <p class="form-aviso">Esta profesional no tiene horarios libres ese día.</p>
        }
        <div class="f">
          <label for="c-status">Estado</label>
          <select id="c-status" formControlName="status">
            @for (status of statuses; track status) { <option [value]="status">{{ status }}</option> }
          </select>
        </div>
      </form>
    </app-drawer>
  `
})
export class AppointmentDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() appointment: Appointment | null = null;
  @Input() initialDate = '';
  @Output() close = new EventEmitter<void>();

  protected readonly services = inject(ServicesService);
  private readonly professionals = inject(ProfessionalsService);
  private readonly appointments = inject(AppointmentsService);
  protected readonly formatTimeAMPM = formatTimeAMPM;
  protected readonly formatCurrency = formatCurrency;
  protected readonly consultationService = CONSULTATION_SERVICE;
  protected readonly statuses = APPOINTMENT_STATUSES;

  protected readonly form = inject(NonNullableFormBuilder).group({
    clientName: ['', [Validators.required, notBlankValidator]],
    phone: ['', [Validators.required, Validators.pattern(PERU_MOBILE_PATTERN)]],
    service: ['', Validators.required],
    professionalId: ['', Validators.required],
    date: ['', Validators.required],
    time: ['', Validators.required],
    status: ['confirmada' as AppointmentStatus]
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    const current = this.appointment;
    this.form.reset({
      clientName: current?.clientName ?? '',
      phone: current?.phone ?? '',
      service: current?.service ?? '',
      professionalId: current?.professionalId ?? '',
      date: current?.date ?? (this.initialDate || todayISO()),
      time: current?.time ?? '',
      status: current?.status ?? 'confirmada',
    });
  }

  /** Keeps inactive or removed service selectable when editing an existing appointment. */
  protected legacyService(): string | null {
    const current = this.appointment?.service;
    if (!current || current === CONSULTATION_SERVICE) return null;
    return this.services.activeItems().some((item) => item.name === current) ? null : current;
  }

  protected candidates() {
    const serviceName = this.form.controls.service.value;
    const category = this.services.findByName(serviceName)?.category
      ?? (serviceName === this.appointment?.service ? this.appointment.category : '');
    return this.professionals.byCategory(category);
  }

  protected availableSlots(): string[] {
    const { professionalId, date, service } = this.form.getRawValue();
    if (!professionalId || !date) return [];
    const duration = this.durationFor(service);
    return TIME_SLOTS.filter((slot) =>
      this.appointments.isAvailable(professionalId, date, slot, duration, this.appointment?.id ?? ''));
  }

  protected save(): void {
    if (this.form.invalid) return;
    const values = this.form.getRawValue();
    if (!this.candidates().some((pro) => pro.id === values.professionalId)) {
      this.form.controls.professionalId.setValue('');
      return;
    }
    if (!this.availableSlots().includes(values.time)) {
      this.form.controls.time.setValue('');
      return;
    }

    const serviceItem = this.services.findByName(values.service);
    const matchesExisting = this.appointment && values.service === this.appointment.service;
    const payload = {
      clientName: values.clientName.trim(),
      phone: values.phone,
      service: serviceItem?.name ?? values.service,
      category: serviceItem?.category ?? (matchesExisting ? this.appointment!.category : ''),
      professionalId: values.professionalId,
      date: values.date,
      time: values.time,
      duration: this.durationFor(values.service),
      price: serviceItem?.price ?? (matchesExisting ? this.appointment!.price : 0),
      status: values.status,
    };

    if (this.appointment) {
      this.appointments.update(this.appointment.id, payload);
    } else {
      this.appointments.create({ ...payload, mode: 'Cita para un servicio', payment: null, source: 'panel' });
    }
    this.close.emit();
  }

  private durationFor(serviceName: string): number {
    return this.services.findByName(serviceName)?.duration
      ?? (serviceName === this.appointment?.service ? this.appointment.duration : DEFAULT_DURATION_MIN);
  }
}
