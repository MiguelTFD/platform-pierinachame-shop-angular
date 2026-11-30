import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { SpecialistProfile, specialistFullName } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Manage Keycloak roles and reset password for a staff member. */
@Component({
  standalone: true,
  selector: 'app-user-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" [title]="user ? 'Roles y clave · ' + fullName(user) : 'Cuenta'" formId="user-role-form" (close)="close.emit()">
      <form id="user-role-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        <fieldset class="cat-opciones">
          <legend>Roles en Keycloak <span>Marca los roles asignados</span></legend>
          <div class="cat-grid">
            @for (role of availableRoles(); track role) {
              @let assigned = selectedRoles().includes(role);
              <label class="cat-op" [class.on]="assigned">
                <input type="checkbox" [checked]="assigned" (change)="toggleRole(role)">
                <span class="cat-caja" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                <span class="cat-txt">{{ role }}</span>
                <span class="cat-si" aria-hidden="true">{{ assigned ? 'Sí' : 'No' }}</span>
              </label>
            }
          </div>
        </fieldset>

        <div class="f">
          <label for="u-password">Restablecer contraseña en Keycloak (opcional, mín. 8 caracteres)</label>
          <input id="u-password" type="password" formControlName="newPassword" minlength="8" autocomplete="new-password" placeholder="Déjala vacía para no cambiarla">
        </div>
        <label class="check">
          <input type="checkbox" formControlName="temporary">
          <span>Pedir cambio de contraseña en el próximo inicio</span>
        </label>

        @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
      </form>
    </app-drawer>
  `
})
export class UserDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() user: SpecialistProfile | null = null;
  @Output() close = new EventEmitter<void>();

  private readonly professionals = inject(ProfessionalsService);
  protected readonly fullName = specialistFullName;

  protected readonly initialRoles = signal<string[]>([]);
  protected readonly selectedRoles = signal<string[]>([]);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    newPassword: [''],
    temporary: [false],
  });

  protected availableRoles(): string[] {
    const fromRealm = this.professionals.realmRoles().map((r) => r.name);
    const merged = new Set(['ADMIN', 'SPECIALIST', 'STAFF', ...fromRealm, ...this.selectedRoles()]);
    return [...merged];
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open || !this.user) return;
    this.errorMessage.set('');
    this.form.reset({ newPassword: '', temporary: false });
    void this.loadCurrentRoles(this.user.id);
  }

  protected toggleRole(role: string): void {
    this.selectedRoles.update((list) =>
      list.includes(role) ? list.filter((item) => item !== role) : [...list, role]);
  }

  protected async save(): Promise<void> {
    if (!this.user) return;
    const { newPassword, temporary } = this.form.getRawValue();
    if (newPassword && newPassword.length < 8) {
      this.errorMessage.set('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    const before = new Set(this.initialRoles());
    const after = new Set(this.selectedRoles());
    const toAdd = [...after].filter((role) => !before.has(role));
    const toRemove = [...before].filter((role) => !after.has(role));

    this.errorMessage.set('');
    try {
      if (toAdd.length) await this.professionals.assignRoles(this.user.id, toAdd);
      if (toRemove.length) await this.professionals.removeRoles(this.user.id, toRemove);
      if (newPassword) await this.professionals.resetPassword(this.user.id, newPassword, temporary);
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudieron actualizar los permisos o contraseña.'));
    }
  }

  private async loadCurrentRoles(specialistId: string): Promise<void> {
    try {
      const roles = await this.professionals.getSpecialistRoles(specialistId);
      this.initialRoles.set(roles);
      this.selectedRoles.set([...roles]);
    } catch {
      this.initialRoles.set([]);
      this.selectedRoles.set([]);
    }
  }
}
