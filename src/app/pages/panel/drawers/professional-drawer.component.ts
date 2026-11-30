import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { IMAGE_ACCEPT_ATTR, readImagePreview, validateImageFile } from '../../../core/media';
import { SpecialistProfile, isEntityActive, specialistFullName } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { PERU_MOBILE_PATTERN, notBlankValidator } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Create or edit a specialist profile (synced live with Keycloak + multipart avatar upload). */
@Component({
  standalone: true,
  selector: 'app-professional-drawer',
  imports: [ReactiveFormsModule, DrawerComponent, AvatarComponent],
  template: `
    <app-drawer [open]="open" [title]="professional ? 'Editar especialista' : 'Nueva especialista'"
                formId="professional-form" (close)="close.emit()">
      <form id="professional-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">

        <div class="foto-editor">
          <app-avatar [name]="previewName()" [photo]="previewUrl()" [size]="104" />
          <div>
            <label class="btn-sm btn-ghost foto-btn">
              <i class="fa-solid fa-camera"></i> {{ previewUrl() ? 'Cambiar foto' : 'Subir foto' }}
              <input type="file" [accept]="imageAccept" (change)="selectPhoto($event)" hidden>
            </label>
            <p class="mini">JPEG, PNG o WEBP (máx. 5 MB).</p>
            @if (photoError()) { <p class="form-aviso">{{ photoError() }}</p> }
          </div>
        </div>

        <div class="row2">
          <div class="f">
            <label for="p-firstName">Nombre</label>
            <input id="p-firstName" formControlName="firstName" required maxlength="50" placeholder="Ej. Ana">
          </div>
          <div class="f">
            <label for="p-lastName">Apellido</label>
            <input id="p-lastName" formControlName="lastName" required maxlength="50" placeholder="Ej. Torres">
          </div>
        </div>

        @if (!professional) {
          <div class="row2">
            <div class="f">
              <label for="p-email">Correo (Keycloak)</label>
              <input id="p-email" type="email" formControlName="email" required placeholder="ana@pierinachame.studio">
            </div>
            <div class="f">
              <label for="p-password">Contraseña inicial</label>
              <input id="p-password" type="password" formControlName="password" required minlength="8" placeholder="Mín. 8 caracteres">
            </div>
          </div>
        }

        <div class="row2">
          <div class="f">
            <label for="p-specialty">Especialidad</label>
            <input id="p-specialty" formControlName="specialty" required maxlength="60" placeholder="Ej. Manicurista">
          </div>
          <div class="f">
            <label for="p-phone">Celular</label>
            <input id="p-phone" formControlName="phoneNumber" pattern="9[0-9]{8}" maxlength="9" inputmode="numeric" placeholder="9XXXXXXXX">
          </div>
        </div>

        <div class="f">
          <label for="p-bio">Biografía</label>
          <textarea id="p-bio" formControlName="bio" maxlength="250" placeholder="Especialidad y experiencia"></textarea>
        </div>

        <div class="row2">
          <div class="f">
            <label for="p-docType">Tipo doc.</label>
            <input id="p-docType" formControlName="documentType" maxlength="20" placeholder="DNI">
          </div>
          <div class="f">
            <label for="p-docNum">Nro. doc.</label>
            <input id="p-docNum" formControlName="documentNumber" maxlength="20" placeholder="45678912">
          </div>
        </div>

        <label class="check"><input type="checkbox" formControlName="isActive"><span>Activa (habilitada para iniciar sesión y recibir citas)</span></label>

        @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
      </form>
    </app-drawer>
  `
})
export class ProfessionalDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() professional: SpecialistProfile | null = null;
  @Output() close = new EventEmitter<void>();

  private readonly professionals = inject(ProfessionalsService);

  protected readonly imageAccept = IMAGE_ACCEPT_ATTR;
  protected readonly previewUrl = signal('');
  protected readonly photoError = signal('');
  protected readonly errorMessage = signal('');
  private selectedFile: File | null = null;

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, notBlankValidator]],
    lastName: ['', [Validators.required, notBlankValidator]],
    email: [''],
    password: [''],
    specialty: ['', [Validators.required, notBlankValidator]],
    phoneNumber: ['', Validators.pattern(PERU_MOBILE_PATTERN)],
    bio: [''],
    documentType: ['DNI'],
    documentNumber: [''],
    isActive: [true],
  });

  protected previewName(): string {
    const v = this.form.getRawValue();
    return `${v.firstName} ${v.lastName}`.trim() || (this.professional ? specialistFullName(this.professional) : '?');
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    const current = this.professional;
    this.selectedFile = null;
    this.photoError.set('');
    this.errorMessage.set('');
    this.previewUrl.set(this.professionals.avatarUrlOf(current));

    this.form.reset({
      firstName: current?.firstName ?? '',
      lastName: current?.lastName ?? '',
      email: current?.email ?? '',
      password: '',
      specialty: current?.specialty ?? '',
      phoneNumber: current?.phoneNumber ?? '',
      bio: current?.bio ?? '',
      documentType: current?.documentType ?? 'DNI',
      documentNumber: current?.documentNumber ?? '',
      isActive: current ? isEntityActive(current) : true,
    });
  }

  protected async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      this.photoError.set(validationError);
      return;
    }
    this.selectedFile = file;
    this.photoError.set('');
    this.previewUrl.set(await readImagePreview(file));
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.errorMessage.set('');

    try {
      if (this.professional) {
        await this.professionals.updateSpecialist(this.professional.id, {
          firstName: v.firstName.trim(),
          lastName: v.lastName.trim(),
          phoneNumber: v.phoneNumber.trim() || undefined,
          specialty: v.specialty.trim(),
          bio: v.bio.trim() || undefined,
          documentType: v.documentType.trim() || undefined,
          documentNumber: v.documentNumber.trim() || undefined,
          isActive: v.isActive,
        });
        if (this.selectedFile) {
          await this.professionals.uploadSpecialistAvatar(this.professional.id, this.selectedFile);
        }
      } else {
        if (!v.email.trim() || v.password.length < 8) {
          this.errorMessage.set('Ingresa un correo válido y una contraseña de al menos 8 caracteres.');
          return;
        }
        await this.professionals.createSpecialist({
          email: v.email.trim().toLowerCase(),
          password: v.password,
          firstName: v.firstName.trim(),
          lastName: v.lastName.trim(),
          phoneNumber: v.phoneNumber.trim(),
          specialty: v.specialty.trim(),
          bio: v.bio.trim() || undefined,
          documentType: v.documentType.trim() || undefined,
          documentNumber: v.documentNumber.trim() || undefined,
          roles: ['SPECIALIST'],
          isActive: v.isActive,
        }, this.selectedFile);
      }
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudo guardar la especialista.'));
    }
  }
}
