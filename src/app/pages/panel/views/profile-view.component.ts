import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth.service';
import { UsersService } from '../../../core/users.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Professional profile details and password change form. */
@Component({
  standalone: true,
  selector: 'app-profile-view',
  imports: [AvatarComponent],
  template: `
    <div class="panel-grid-2">
      <div class="panel-box perfil">
        <app-avatar [name]="auth.displayName()" [photo]="auth.professional()?.photo ?? ''" [size]="112" />
        <h2>{{ auth.displayName() }}</h2>
        <p class="mini">{{ auth.professional()?.specialty }}</p>
        <div class="chips">
          @for (category of auth.professional()?.categories ?? []; track category) { <span class="chip">{{ category }}</span> }
        </div>
        <p class="mini">{{ auth.session()?.email }}</p>
        <p class="mini">Tu nombre y tu foto los actualiza la administradora en <b>Profesionales</b>.</p>
      </div>

      <form class="panel-box form-simple" (submit)="changePassword($event, currentInput, newInput, confirmInput)">
        <h2>Cambiar contraseña</h2>
        <label>Contraseña actual<input class="campo" type="password" #currentInput required autocomplete="current-password"></label>
        <label>Nueva contraseña<input class="campo" type="password" #newInput required minlength="6" autocomplete="new-password"></label>
        <label>Repite la nueva<input class="campo" type="password" #confirmInput required minlength="6" autocomplete="new-password"></label>
        @if (feedbackMessage()) { <p [class]="isSuccess() ? 'form-ok' : 'form-aviso'">{{ feedbackMessage() }}</p> }
        <button class="btn-sm" type="submit">Guardar contraseña</button>
      </form>
    </div>
  `
})
export class ProfileViewComponent {
  protected readonly auth = inject(AuthService);
  private readonly users = inject(UsersService);
  protected readonly feedbackMessage = signal('');
  protected readonly isSuccess = signal(false);

  protected changePassword(
    event: Event,
    currentInput: HTMLInputElement,
    newInput: HTMLInputElement,
    confirmInput: HTMLInputElement,
  ): void {
    event.preventDefault();
    const email = this.auth.session()?.email ?? '';
    const user = this.users.findByEmail(email);
    this.isSuccess.set(false);
    if (!user || user.password !== currentInput.value) {
      return this.feedbackMessage.set('La contraseña actual no es correcta.');
    }
    if (newInput.value.length < 6) {
      return this.feedbackMessage.set('La nueva contraseña debe tener al menos 6 caracteres.');
    }
    if (newInput.value !== confirmInput.value) {
      return this.feedbackMessage.set('Las contraseñas nuevas no coinciden.');
    }
    this.users.changePassword(email, newInput.value);
    this.isSuccess.set(true);
    this.feedbackMessage.set('¡Listo! Tu contraseña se cambió.');
    currentInput.value = newInput.value = confirmInput.value = '';
  }
}
