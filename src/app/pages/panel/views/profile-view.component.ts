import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { AuthService } from '../../../core/auth.service';
import { IMAGE_ACCEPT_ATTR, validateImageFile } from '../../../core/media';
import { ProfessionalsService } from '../../../core/professionals.service';
import { notBlankValidator } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Own staff profile editor (PUT /api/v1/profiles/me + POST /api/v1/profiles/me/avatar). */
@Component({
  standalone: true,
  selector: 'app-profile-view',
  imports: [ReactiveFormsModule, AvatarComponent],
  template: `
    <div class="panel-grid-2">
      <div class="panel-box perfil">
        <app-avatar [name]="auth.displayName()" [photo]="avatarUrl()" [size]="112" />
        <h2>{{ auth.displayName() }}</h2>
        <p class="mini">{{ auth.staffProfile()?.specialty }}</p>
        <p class="mini">{{ auth.session()?.email }}</p>
        <label class="btn-sm btn-ghost foto-btn" style="margin-top:10px;">
          <i class="fa-solid fa-camera"></i> Cambiar mi foto
          <input type="file" [accept]="imageAccept" (change)="uploadAvatar($event)" hidden>
        </label>
        <p class="mini">JPEG, PNG o WEBP (máx. 5 MB).</p>
      </div>

      <form class="panel-box form-simple" [formGroup]="form" (ngSubmit)="save()">
        <h2>Mis datos</h2>
        <label>Nombre<input class="campo" formControlName="firstName" required maxlength="50"></label>
        <label>Apellido<input class="campo" formControlName="lastName" required maxlength="50"></label>
        <label>Celular<input class="campo" formControlName="phoneNumber" maxlength="9" inputmode="numeric"></label>
        <label>Especialidad<input class="campo" formControlName="specialty" maxlength="60"></label>
        <label>Biografía<textarea class="campo" formControlName="bio" maxlength="250"></textarea></label>
        @if (feedbackMessage()) { <p [class]="isSuccess() ? 'form-ok' : 'form-aviso'">{{ feedbackMessage() }}</p> }
        <button class="btn-sm" type="submit" [disabled]="saving()">{{ saving() ? 'Guardando…' : 'Guardar cambios' }}</button>
      </form>
    </div>
  `
})
export class ProfileViewComponent {
  protected readonly auth = inject(AuthService);
  private readonly professionals = inject(ProfessionalsService);

  protected readonly imageAccept = IMAGE_ACCEPT_ATTR;
  protected readonly feedbackMessage = signal('');
  protected readonly isSuccess = signal(false);
  protected readonly saving = signal(false);
  protected readonly avatarUrl = computed(() => this.professionals.avatarUrlOf(this.auth.staffProfile()));

  protected readonly form = inject(NonNullableFormBuilder).group({
    firstName: ['', [Validators.required, notBlankValidator]],
    lastName: ['', [Validators.required, notBlankValidator]],
    phoneNumber: [''],
    specialty: [''],
    bio: [''],
  });

  constructor() {
    afterNextRender(() => void this.loadProfile());
  }

  private async loadProfile(): Promise<void> {
    const profile = await this.auth.loadMyStaffProfile();
    if (!profile) return;
    this.form.reset({
      firstName: profile.firstName ?? '',
      lastName: profile.lastName ?? '',
      phoneNumber: profile.phoneNumber ?? '',
      specialty: profile.specialty ?? '',
      bio: profile.bio ?? '',
    });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.feedbackMessage.set('');
    try {
      const updated = await this.professionals.updateOwnProfile({
        firstName: v.firstName.trim(),
        lastName: v.lastName.trim(),
        phoneNumber: v.phoneNumber.trim() || undefined,
        specialty: v.specialty.trim() || undefined,
        bio: v.bio.trim() || undefined,
      });
      this.auth.staffProfile.set(updated);
      this.isSuccess.set(true);
      this.feedbackMessage.set('¡Listo! Tu perfil se actualizó.');
    } catch (error) {
      this.isSuccess.set(false);
      this.feedbackMessage.set(getApiErrorMessage(error, 'No se pudo actualizar tu perfil.'));
    } finally {
      this.saving.set(false);
    }
  }

  protected async uploadAvatar(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      this.isSuccess.set(false);
      this.feedbackMessage.set(validationError);
      return;
    }
    this.feedbackMessage.set('');
    try {
      const updated = await this.professionals.uploadOwnAvatar(file);
      this.auth.staffProfile.set(updated);
      this.isSuccess.set(true);
      this.feedbackMessage.set('Foto actualizada.');
    } catch (error) {
      this.isSuccess.set(false);
      this.feedbackMessage.set(getApiErrorMessage(error, 'No se pudo subir la foto.'));
    }
  }
}
