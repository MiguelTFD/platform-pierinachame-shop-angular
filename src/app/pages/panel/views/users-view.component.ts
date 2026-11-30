import { Component, afterNextRender, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { SpecialistProfile, isEntityActive, specialistFullName } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { UserDrawerComponent } from '../drawers/user-drawer.component';

/** Panel Keycloak staff accounts, realm roles creation, and password resets. */
@Component({
  standalone: true,
  selector: 'app-users-view',
  imports: [AvatarComponent, UserDrawerComponent],
  template: `
    <div class="bar">
      <p>Administra roles en Keycloak y restablece contraseñas del equipo.</p>
      <form class="filtros" (submit)="createRole($event, roleInput, roleDescInput)">
        <input class="campo" #roleInput placeholder="Nuevo rol Keycloak (ej. MANAGER)" maxlength="40" aria-label="Nombre del rol">
        <input class="campo" #roleDescInput placeholder="Descripción (opcional)" maxlength="120" aria-label="Descripción del rol">
        <button class="btn-sm" type="submit"><i class="fa-solid fa-plus"></i> Crear rol</button>
      </form>
    </div>

    @if (professionals.realmRoles().length) {
      <div class="chips" style="margin-bottom:14px;">
        @for (role of professionals.realmRoles(); track role.name) {
          <span class="chip" [attr.title]="role.description || role.name">{{ role.name }}</span>
        }
      </div>
    }

    <div class="table-wrap">
      <table class="tabla-movil">
        <thead><tr><th>Persona</th><th>Correo</th><th>Especialidad</th><th>Estado</th><th><span class="sr">Acciones</span></th></tr></thead>
        <tbody>
          @for (staff of professionals.items(); track staff.id) {
            <tr>
              <td data-label="Persona">
                <span class="fila-avatar">
                  <app-avatar [name]="fullName(staff)" [photo]="professionals.avatarUrlOf(staff)" [size]="34" />
                  <b>{{ fullName(staff) }}</b>
                </span>
              </td>
              <td data-label="Correo">{{ staff.email || '—' }}</td>
              <td data-label="Especialidad">{{ staff.specialty }}</td>
              <td data-label="Estado">
                <span class="tag" [class.on]="isActive(staff)" [class.off]="!isActive(staff)">
                  {{ isActive(staff) ? 'Activa' : 'Inactiva' }}
                </span>
              </td>
              <td class="acc">
                <button class="btn-sm btn-ghost" type="button" (click)="openDrawer(staff)">
                  <i class="fa-solid fa-shield-halved"></i> Roles / Clave
                </button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="mini">No hay cuentas de equipo cargadas.</td></tr>
          }
        </tbody>
      </table>
    </div>
    <p class="mini">Para crear una nueva especialista con acceso a Keycloak, usa la sección <b>Especialistas</b>.</p>

    <app-user-drawer [open]="drawerOpen()" [user]="selectedUser()" (close)="drawerOpen.set(false)" />
  `
})
export class UsersViewComponent {
  protected readonly professionals = inject(ProfessionalsService);
  private readonly notifications = inject(NotificationsService);
  protected readonly fullName = specialistFullName;
  protected readonly isActive = isEntityActive;

  protected readonly drawerOpen = signal(false);
  protected readonly selectedUser = signal<SpecialistProfile | null>(null);

  constructor() {
    afterNextRender(() => {
      void Promise.allSettled([this.professionals.loadAllStaff(), this.professionals.loadRealmRoles()]);
    });
  }

  protected openDrawer(user: SpecialistProfile): void {
    this.selectedUser.set(user);
    this.drawerOpen.set(true);
  }

  protected async createRole(event: Event, input: HTMLInputElement, descInput: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const name = input.value.trim().toUpperCase();
    const description = descInput.value.trim();
    if (!name) return;
    try {
      await this.professionals.createRealmRole(name, description);
      input.value = '';
      descInput.value = '';
      this.notifications.show('Rol creado', `El rol ${name} fue creado en Keycloak.`);
    } catch (error) {
      this.notifications.show('Error al crear rol', getApiErrorMessage(error));
    }
  }
}
