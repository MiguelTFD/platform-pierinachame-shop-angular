import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth.service';
import { User } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { UsersService } from '../../../core/users.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { UserDrawerComponent } from '../drawers/user-drawer.component';

/** Panel user accounts and roles management. */
@Component({
  standalone: true,
  selector: 'app-users-view',
  imports: [AvatarComponent, UserDrawerComponent],
  template: `
    <div class="bar">
      <p>Cada profesional entra con su cuenta y solo ve su agenda, sus clientas y sus comisiones.</p>
      <button class="btn-sm" type="button" (click)="openDrawer(null)"><i class="fa-solid fa-plus"></i> Nueva cuenta</button>
    </div>

    <div class="table-wrap">
      <table class="tabla-movil">
        <thead><tr><th>Persona</th><th>Correo</th><th>Rol</th><th><span class="sr">Acciones</span></th></tr></thead>
        <tbody>
          @for (user of users.items(); track user.email) {
            <tr>
              <td data-label="Persona">
                <span class="fila-avatar">
                  <app-avatar [name]="user.name" [photo]="photoOf(user)" [size]="34" /><b>{{ user.name }}</b>
                </span>
              </td>
              <td data-label="Correo">{{ user.email }}</td>
              <td data-label="Rol"><span class="tag" [class.on]="user.role === 'admin'">{{ roleLabel(user) }}</span></td>
              <td class="acc">
                <button class="icon-btn" type="button" [attr.aria-label]="'Editar cuenta de ' + user.name" (click)="openDrawer(user)"><i class="fa-solid fa-pen"></i></button>
                <button class="icon-btn" type="button" [attr.aria-label]="'Eliminar cuenta de ' + user.name"
                        [disabled]="user.email === auth.session()?.email" (click)="remove(user)"><i class="fa-regular fa-trash-can"></i></button>
              </td>
            </tr>
          }
        </tbody>
      </table>
    </div>
    <p class="mini">¿Alguien olvidó su contraseña? Edita su cuenta y escribe una nueva.</p>

    <app-user-drawer [open]="drawerOpen()" [user]="selectedUser()" (close)="drawerOpen.set(false)" />
  `
})
export class UsersViewComponent {
  protected readonly users = inject(UsersService);
  protected readonly auth = inject(AuthService);
  private readonly professionals = inject(ProfessionalsService);

  protected readonly drawerOpen = signal(false);
  protected readonly selectedUser = signal<User | null>(null);

  protected photoOf(user: User): string {
    return this.professionals.getById(user.professionalId)?.photo ?? '';
  }

  protected roleLabel(user: User): string {
    return user.role === 'admin'
      ? 'Administradora'
      : this.professionals.getById(user.professionalId)?.specialty ?? 'Profesional';
  }

  protected openDrawer(user: User | null): void {
    this.selectedUser.set(user);
    this.drawerOpen.set(true);
  }

  protected remove(user: User): void {
    if (window.confirm(`¿Eliminar la cuenta de ${user.name}? Ya no podrá entrar al panel.`)) {
      this.users.remove(user.email);
    }
  }
}
