import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../../core/auth.service';
import { Role, User } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { UsersService } from '../../../core/users.service';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Create or edit a panel user account (also used to reset passwords). */
@Component({
  standalone: true,
  selector: 'app-user-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" [title]="user ? 'Editar cuenta' : 'Nueva cuenta'" formId="user-form" (close)="close.emit()">
      <form id="user-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        <div class="f">
          <label for="u-role">Rol</label>
          <select id="u-role" formControlName="role" (change)="onRoleChange()">
            <option value="professional">Profesional</option>
            <option value="admin">Administradora</option>
          </select>
        </div>
        @if (form.controls.role.value === 'professional') {
          <div class="f">
            <label for="u-pro">Profesional vinculada</label>
            <select id="u-pro" formControlName="professionalId" (change)="onProfessionalSelect()" required>
              <option value="">Elige</option>
              @for (pro of professionals.items(); track pro.id) { <option [value]="pro.id">{{ pro.name }} ({{ pro.specialty }})</option> }
            </select>
          </div>
        }
        <div class="f"><label for="u-name">Nombre</label><input id="u-name" formControlName="name" required maxlength="50"></div>
        <div class="f"><label for="u-email">Correo</label><input id="u-email" type="email" formControlName="email" required autocomplete="off"></div>
        <div class="f">
          <label for="u-password">{{ user ? 'Nueva contraseña (déjala vacía para no cambiarla)' : 'Contraseña' }}</label>
          <input id="u-password" type="text" formControlName="password" [required]="!user" minlength="6" autocomplete="off">
        </div>
        @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
      </form>
    </app-drawer>
  `
})
export class UserDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() user: User | null = null;
  @Output() close = new EventEmitter<void>();

  protected readonly professionals = inject(ProfessionalsService);
  private readonly users = inject(UsersService);
  private readonly auth = inject(AuthService);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    role: ['professional' as Role],
    professionalId: [''],
    name: ['', [Validators.required, notBlankValidator]],
    email: ['', [Validators.required, Validators.email]],
    password: ['']
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    const current = this.user;
    this.form.reset({
      role: current?.role ?? 'professional',
      professionalId: current?.professionalId ?? '',
      name: current?.name ?? '',
      email: current?.email ?? '',
      password: '',
    });
    this.errorMessage.set('');
  }

  protected onRoleChange(): void {
    if (this.form.controls.role.value === 'admin') this.form.controls.professionalId.setValue('');
  }

  protected onProfessionalSelect(): void {
    const pro = this.professionals.getById(this.form.controls.professionalId.value);
    if (pro) this.form.controls.name.setValue(pro.name);
  }

  protected save(): void {
    if (this.form.invalid) return;
    const values = this.form.getRawValue();
    const email = values.email.trim().toLowerCase();
    const existing = this.users.findByEmail(email);
    if (existing && existing.email !== this.user?.email) {
      this.errorMessage.set('Ya existe una cuenta con ese correo.');
      return;
    }
    if (values.role === 'professional' && !values.professionalId) {
      this.errorMessage.set('Elige la profesional vinculada.');
      return;
    }

    const professionalId = values.role === 'professional' ? values.professionalId : '';
    const name = values.name.trim();
    const previousEmail = this.user?.email;

    this.users.save({
      email,
      name,
      role: values.role,
      professionalId,
      password: values.password || this.user?.password || '',
    }, previousEmail);

    if (previousEmail) {
      this.auth.syncSession(previousEmail, { email, name, role: values.role, professionalId });
    }
    this.close.emit();
  }
}
