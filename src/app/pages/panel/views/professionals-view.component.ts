import { Component, computed, inject, signal } from '@angular/core';
import { AppointmentsService } from '../../../core/appointments.service';
import { todayISO } from '../../../core/dates';
import { Professional } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { ProfessionalDrawerComponent } from '../drawers/professional-drawer.component';

/** Team view: manage active specialists, photos, and assigned categories. */
@Component({
  standalone: true,
  selector: 'app-professionals-view',
  imports: [AvatarComponent, ProfessionalDrawerComponent],
  template: `
    <div class="bar">
      <p>{{ professionals.activeItems().length }} profesionales activas. Gestiona sus datos, fotos y las categorías que atienden.</p>
      <button class="btn-sm" type="button" (click)="openDrawer(null)"><i class="fa-solid fa-plus"></i> Nueva profesional</button>
    </div>

    <div class="cards">
      @for (pro of professionals.items(); track pro.id) {
        <article class="pro-card" [class.inactiva]="!pro.active">
          <button type="button" class="pro-foto" (click)="openDrawer(pro)" [attr.aria-label]="'Cambiar foto de ' + pro.name">
            <app-avatar [name]="pro.name" [photo]="pro.photo" [size]="96" />
            <span class="pro-foto-tip"><i class="fa-solid fa-camera"></i></span>
          </button>
          <h3>{{ pro.name }}</h3>
          <p class="mini">{{ pro.specialty }}</p>
          <div class="chips">
            @for (category of pro.categories; track category) { <span class="chip">{{ category }}</span> }
          </div>
          <p class="mini">{{ upcomingCountByPro().get(pro.id) ?? 0 }} citas próximas · {{ pro.active ? 'Activa' : 'Inactiva' }}</p>
          <div class="card-acc">
            <button class="btn-sm btn-ghost" type="button" (click)="openDrawer(pro)"><i class="fa-solid fa-pen"></i> Editar</button>
            <button class="icon-btn" type="button" [attr.aria-label]="'Eliminar a ' + pro.name" (click)="remove(pro)">
              <i class="fa-regular fa-trash-can"></i>
            </button>
          </div>
        </article>
      }
    </div>

    <app-professional-drawer [open]="drawerOpen()" [professional]="selectedProfessional()" (close)="drawerOpen.set(false)" />
  `
})
export class ProfessionalsViewComponent {
  protected readonly professionals = inject(ProfessionalsService);
  private readonly appointments = inject(AppointmentsService);

  protected readonly drawerOpen = signal(false);
  protected readonly selectedProfessional = signal<Professional | null>(null);

  protected readonly upcomingCountByPro = computed(() => {
    const today = todayISO();
    const map = new Map<string, number>();
    for (const item of this.appointments.items()) {
      if (item.date >= today && item.status !== 'cancelada') {
        map.set(item.professionalId, (map.get(item.professionalId) ?? 0) + 1);
      }
    }
    return map;
  });

  protected openDrawer(pro: Professional | null): void {
    this.selectedProfessional.set(pro);
    this.drawerOpen.set(true);
  }

  protected remove(pro: Professional): void {
    const count = this.upcomingCountByPro().get(pro.id) ?? 0;
    const warning = count ? `\n\nTiene ${count} citas próximas. Mejor desactívala en "Editar" para no perderlas.` : '';
    if (window.confirm(`¿Eliminar a ${pro.name}?${warning}`)) this.professionals.remove(pro.id);
  }
}
