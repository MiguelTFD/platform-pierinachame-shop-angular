import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth.service';
import { fromMinutes, toMinutes, todayISO } from '../../../core/dates';
import { CreateSlotInput, specialistFullName } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { SchedulesService } from '../../../core/schedules.service';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Batch-create time slots for a specialist via POST /api/v1/schedules/specialists/{id}/slots. */
@Component({
  standalone: true,
  selector: 'app-appointment-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" title="Crear horarios" formId="slot-batch-form" saveLabel="Publicar horarios" (close)="close.emit()">
      <form id="slot-batch-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        @if (auth.isAdmin()) {
          <div class="f">
            <label for="slot-pro">Especialista</label>
            <select id="slot-pro" formControlName="specialistId" required>
              <option value="">Elige una especialista</option>
              @for (pro of professionals.activeItems(); track pro.id) {
                <option [value]="pro.id">{{ fullName(pro) }} ({{ pro.specialty }})</option>
              }
            </select>
          </div>
        }
        <div class="f">
          <label for="slot-date">Fecha</label>
          <input id="slot-date" type="date" formControlName="slotDate" required>
        </div>
        <div class="row2">
          <div class="f">
            <label for="slot-start">Desde</label>
            <input id="slot-start" type="time" formControlName="startTime" required>
          </div>
          <div class="f">
            <label for="slot-end">Hasta</label>
            <input id="slot-end" type="time" formControlName="endTime" required>
          </div>
        </div>
        <div class="f">
          <label for="slot-step">Duración de cada bloque (minutos)</label>
          <select id="slot-step" formControlName="stepMinutes">
            <option [ngValue]="30">30 minutos</option>
            <option [ngValue]="60">60 minutos</option>
            <option [ngValue]="90">90 minutos</option>
            <option [ngValue]="120">120 minutos</option>
          </select>
        </div>
        <p class="mini">Se crearán hasta 100 bloques consecutivos y se publicarán en vivo en la web.</p>
        @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
      </form>
    </app-drawer>
  `
})
export class AppointmentDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() initialDate = '';
  @Output() close = new EventEmitter<void>();
  @Output() created = new EventEmitter<void>();

  protected readonly auth = inject(AuthService);
  protected readonly professionals = inject(ProfessionalsService);
  private readonly schedules = inject(SchedulesService);
  protected readonly fullName = specialistFullName;
  protected readonly errorMessage = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    specialistId: [''],
    slotDate: [todayISO(), Validators.required],
    startTime: ['09:00', Validators.required],
    endTime: ['18:00', Validators.required],
    stepMinutes: [60, [Validators.required, Validators.min(15)]],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    this.errorMessage.set('');
    this.form.reset({
      specialistId: this.auth.isAdmin() ? '' : (this.auth.session()?.specialistId ?? ''),
      slotDate: this.initialDate || todayISO(),
      startTime: '09:00',
      endTime: '18:00',
      stepMinutes: 60,
    });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) return;
    const values = this.form.getRawValue();
    const specialistId = this.auth.isAdmin() ? values.specialistId : (this.auth.session()?.specialistId ?? '');
    if (!specialistId) {
      this.errorMessage.set('Selecciona una especialista.');
      return;
    }

    const startMin = toMinutes(values.startTime);
    const endMin = toMinutes(values.endTime);
    const step = Number(values.stepMinutes);
    if (endMin <= startMin || step <= 0) {
      this.errorMessage.set('La hora de fin debe ser mayor a la hora de inicio.');
      return;
    }

    const slots: CreateSlotInput[] = [];
    for (let cursor = startMin; cursor + step <= endMin && slots.length < 100; cursor += step) {
      slots.push({
        slotDate: values.slotDate,
        startTime: fromMinutes(cursor),
        endTime: fromMinutes(cursor + step),
      });
    }

    if (!slots.length) {
      this.errorMessage.set('El rango elegido es menor que la duración de un bloque.');
      return;
    }

    this.errorMessage.set('');
    try {
      await this.schedules.createSlots(specialistId, slots);
      this.created.emit();
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudieron crear los horarios.'));
    }
  }
}
