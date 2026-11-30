import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { AppointmentsService } from '../../../core/appointments.service';
import { todayISO } from '../../../core/dates';
import { SpecialistProfile, isEntityActive, specialistFullName } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { ProfessionalDrawerComponent } from '../drawers/professional-drawer.component';

/** Team view: manage Keycloak-backed specialists, photos, and active status. */
@Component({
  standalone: true,
  selector: 'app-professionals-view',
  imports: [AvatarComponent, ProfessionalDrawerComponent],
  template: `
    <div class="bar">
      <p>{{ professionals.activeItems().length }} especialistas activas. Sincronizadas en vivo con Keycloak.</p>
      <button class="btn-sm" type="button" (click)="openDrawer(null)"><i class="fa-solid fa-plus"></i> Nueva especialista</button>
    </div>

    <div class="cards">
      @for (pro of professionals.items(); track pro.id) {
        <article class="pro-card" [class.inactiva]="!isActive(pro)">
          <button type="button" class="pro-foto" (click)="openDrawer(pro)" [attr.aria-label]="'Cambiar foto de ' + fullName(pro)">
            <app-avatar [name]="fullName(pro)" [photo]="professionals.avatarUrlOf(pro)" [size]="96" />
            <span class="pro-foto-tip"><i class="fa-solid fa-camera"></i></span>
          </button>
          <h3>{{ fullName(pro) }}</h3>
          <p class="mini">{{ pro.specialty }}</p>
          @if (pro.bio) { <p class="mini">{{ pro.bio }}</p> }
          <p class="mini">{{ upcomingCountByPro().get(pro.id) ?? 0 }} citas próximas · {{ isActive(pro) ? 'Activa' : 'Inactiva' }}</p>
          <div class="card-acc">
            <button class="btn-sm btn-ghost" type="button" (click)="openDrawer(pro)"><i class="fa-solid fa-pen"></i> Editar</button>
            <button class="btn-sm btn-ghost" type="button" (click)="toggleActive(pro)">
              {{ isActive(pro) ? 'Desactivar' : 'Activar' }}
            </button>
          </div>
        </article>
      } @empty {
        <p class="mini">Aún no hay especialistas registradas.</p>
      }
    </div>

    <app-professional-drawer [open]="drawerOpen()" [professional]="selectedProfessional()" (close)="drawerOpen.set(false)" />
  `
})
export class ProfessionalsViewComponent {
  protected readonly professionals = inject(ProfessionalsService);
  private readonly appointments = inject(AppointmentsService);
  private readonly notifications = inject(NotificationsService);
  protected readonly fullName = specialistFullName;
  protected readonly isActive = isEntityActive;

  protected readonly drawerOpen = signal(false);
  protected readonly selectedProfessional = signal<SpecialistProfile | null>(null);

  protected readonly upcomingCountByPro = computed(() => {
    const today = todayISO();
    const map = new Map<string, number>();
    for (const item of this.appointments.items()) {
      if (item.slotDate >= today && item.status !== 'CANCELLED' && item.status !== 'NO_SHOW') {
        map.set(item.specialistId, (map.get(item.specialistId) ?? 0) + 1);
      }
    }
    return map;
  });

  constructor() {
    afterNextRender(() => void this.professionals.loadAllStaff().catch(() => undefined));
  }

  protected openDrawer(pro: SpecialistProfile | null): void {
    this.selectedProfessional.set(pro);
    this.drawerOpen.set(true);
  }

  protected async toggleActive(pro: SpecialistProfile): Promise<void> {
    const next = !isEntityActive(pro);
    try {
      await this.professionals.updateSpecialist(pro.id, {
        firstName: pro.firstName,
        lastName: pro.lastName,
        phoneNumber: pro.phoneNumber,
        specialty: pro.specialty,
        bio: pro.bio,
        documentType: pro.documentType ?? undefined,
        documentNumber: pro.documentNumber ?? undefined,
        isActive: next,
      });
    } catch (error) {
      this.notifications.show('Error al actualizar estado', getApiErrorMessage(error));
    }
  }
}
