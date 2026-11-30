import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { ClientsService } from '../../../core/clients.service';
import { ClientProfile, isEntityActive } from '../../../core/models';
import { NAME_PATTERN, PHONE_PATTERN, mobilePhoneValidator, notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Register a new client (POST /api/v1/auth/register) or inspect full client detail (GET /api/v1/clients/{id}). */
@Component({
  standalone: true,
  selector: 'app-client-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer
      [open]="open"
      [title]="clientId ? 'Detalle de clienta' : 'Nueva clienta'"
      [formId]="clientId ? '' : 'client-register-form'"
      saveLabel="Registrar clienta"
      (close)="close.emit()">
      @if (clientId) {
        @if (loadingDetail()) {
          <p class="mini">Cargando información…</p>
        } @else {
          @if (detail(); as item) {
            <div class="panel-box" style="margin:0;">
              <p><b>{{ item.firstName }} {{ item.lastName }}</b> <span class="mini">(#{{ item.id }})</span></p>
              <p class="mini">Correo: {{ item.email }}</p>
              <p class="mini">Celular: {{ item.phoneNumber }}</p>
              <p class="mini">Dirección: {{ item.address || '—' }}</p>
              <p class="mini">Documento: {{ item.documentType || '—' }} {{ item.documentNumber || '' }}</p>
              <p class="mini">Estado: {{ isActive(item) ? 'Activa' : 'Inactiva' }}</p>
              @if (item.createdAt) { <p class="mini">Registrada: {{ item.createdAt.slice(0, 10) }}</p> }
            </div>
          } @else if (errorMessage()) {
            <p class="form-aviso">{{ errorMessage() }}</p>
          }
        }
      } @else {
        <form id="client-register-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
          <div class="row2">
            <div class="f">
              <label for="cl-firstName">Nombre</label>
              <input id="cl-firstName" formControlName="firstName" required maxlength="100" placeholder="Ej. Carla">
            </div>
            <div class="f">
              <label for="cl-lastName">Apellido</label>
              <input id="cl-lastName" formControlName="lastName" required maxlength="100" placeholder="Ej. Ruiz">
            </div>
          </div>
          <div class="f">
            <label for="cl-address">Dirección</label>
            <input id="cl-address" formControlName="address" required maxlength="255" placeholder="Av. / Jr., distrito">
          </div>
          <div class="row2">
            <div class="f">
              <label for="cl-phone">Celular</label>
              <input id="cl-phone" formControlName="phoneNumber" required pattern="9[0-9]{8}" maxlength="9" inputmode="numeric" placeholder="9XXXXXXXX">
            </div>
            <div class="f">
              <label for="cl-email">Correo</label>
              <input id="cl-email" type="email" formControlName="email" required placeholder="clienta@ejemplo.com">
            </div>
          </div>
          <div class="f">
            <label for="cl-password">Contraseña inicial (mín. 8 caracteres)</label>
            <input id="cl-password" type="password" formControlName="password" required minlength="8" autocomplete="new-password">
          </div>
          <div class="row2">
            <div class="f">
              <label for="cl-docType">Tipo doc. (opcional)</label>
              <input id="cl-docType" formControlName="documentType" maxlength="10" placeholder="DNI">
            </div>
            <div class="f">
              <label for="cl-docNum">Nro. doc. (opcional)</label>
              <input id="cl-docNum" formControlName="documentNumber" maxlength="20" placeholder="12345678">
            </div>
          </div>
          @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
        </form>
      }
    </app-drawer>
  `
})
export class ClientDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() clientId: number | null = null;
  @Output() close = new EventEmitter<void>();

  private readonly clients = inject(ClientsService);
  protected readonly isActive = isEntityActive;

  protected readonly detail = signal<ClientProfile | null>(null);
  protected readonly loadingDetail = signal(false);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    lastName: ['', [Validators.required, notBlankValidator, Validators.pattern(NAME_PATTERN)]],
    address: ['', [Validators.required, notBlankValidator]],
    phoneNumber: ['', [Validators.required, Validators.pattern(PHONE_PATTERN), mobilePhoneValidator]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    documentType: ['DNI'],
    documentNumber: [''],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    this.errorMessage.set('');
    this.detail.set(null);

    if (this.clientId) {
      void this.loadDetail(this.clientId);
    } else {
      this.form.reset({
        firstName: '',
        lastName: '',
        address: '',
        phoneNumber: '',
        email: '',
        password: '',
        documentType: 'DNI',
        documentNumber: '',
      });
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.errorMessage.set('');
    try {
      await this.clients.registerAsAdmin({
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        address: v.address.trim(),
        phoneNumber: v.phoneNumber,
        email: v.email.trim(),
        password: v.password,
        ...(v.documentType.trim() ? { documentType: v.documentType.trim() } : {}),
        ...(v.documentNumber.trim() ? { documentNumber: v.documentNumber.trim() } : {}),
      });
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudo registrar la clienta.'));
    }
  }

  private async loadDetail(id: number): Promise<void> {
    this.loadingDetail.set(true);
    try {
      this.detail.set(await this.clients.getById(id));
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudo cargar el detalle de la clienta.'));
    } finally {
      this.loadingDetail.set(false);
    }
  }
}
