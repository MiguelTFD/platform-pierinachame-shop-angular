import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { formatCurrency } from '../../../core/format';
import { ServiceItem, SpecialistProfile, isEntityActive, specialistFullName } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { ServicesService } from '../../../core/services.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { ServiceDrawerComponent } from '../service-drawer/service-drawer.component';

/** Categories & N:M Service ↔ Specialist assignments via /api/v1/services/{id}/specialists/{specialistId}. */
@Component({
  standalone: true,
  selector: 'app-categories-view',
  imports: [AvatarComponent, ServiceDrawerComponent],
  template: `
    <div class="bar">
      <p>Asigna qué especialistas realizan cada servicio (relación N:M en vivo con el backend).</p>
      <button class="btn-sm" type="button" (click)="openNewService('')"><i class="fa-solid fa-plus"></i> Nuevo servicio</button>
    </div>

    <div class="cat-lista">
      @for (category of services.categories(); track category) {
        @let categoryServices = servicesByCategory().get(category) ?? [];
        <article class="cat-card abierta">
          <div class="cat-head">
            <div class="cat-titulo">
              <h3>{{ category }}</h3>
              <span class="mini">{{ categoryServices.length }} {{ categoryServices.length === 1 ? 'servicio' : 'servicios' }}</span>
            </div>
            <div class="card-acc">
              <button class="btn-sm btn-ghost" type="button" (click)="openNewService(category)">
                <i class="fa-solid fa-plus"></i> Agregar servicio
              </button>
            </div>
          </div>

          <div class="cat-detalle">
            @for (service of categoryServices; track service.id) {
              <div class="cat-servicio">
                <div>
                  <b>{{ service.name }}</b>
                  <span class="mini">{{ service.durationMinutes }} min · {{ formatCurrency(service.price) }}</span>
                </div>
                <span class="tag" [class.on]="isActive(service)" [class.off]="!isActive(service)">
                  {{ isActive(service) ? 'Activo' : 'Inactivo' }}
                </span>
                <button class="btn-sm btn-ghost" type="button" (click)="toggleService(service.id)">
                  {{ expandedServiceId() === service.id ? 'Ocultar especialistas' : 'Especialistas' }}
                </button>
              </div>

              @if (expandedServiceId() === service.id) {
                <div class="cat-grid" style="margin: 10px 0 18px;">
                  @for (pro of professionals.activeItems(); track pro.id) {
                    @let assigned = assignedIds().has(pro.id);
                    <label class="cat-op" [class.on]="assigned">
                      <input type="checkbox" [checked]="assigned" (change)="toggleAssignment(service.id, pro)">
                      <span class="cat-caja" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                      <span class="cat-txt fila-avatar">
                        <app-avatar [name]="fullName(pro)" [photo]="professionals.avatarUrlOf(pro)" [size]="26" />
                        {{ fullName(pro) }}
                      </span>
                      <span class="cat-si" aria-hidden="true">{{ assigned ? 'Sí' : 'No' }}</span>
                    </label>
                  } @empty {
                    <p class="mini">No hay especialistas activas registradas.</p>
                  }
                </div>
              }
            }
          </div>
        </article>
      } @empty {
        <div class="empty">
          <i class="fa-solid fa-tags"></i>
          <h2>Aún no hay categorías</h2>
          <p>Crea tu primer servicio para generar su categoría.</p>
        </div>
      }
    </div>

    <app-service-drawer
      [open]="drawerOpen()"
      [initialCategory]="drawerCategory()"
      (close)="drawerOpen.set(false)" />
  `
})
export class CategoriesViewComponent {
  protected readonly services = inject(ServicesService);
  protected readonly professionals = inject(ProfessionalsService);
  private readonly notifications = inject(NotificationsService);
  protected readonly formatCurrency = formatCurrency;
  protected readonly isActive = isEntityActive;
  protected readonly fullName = specialistFullName;

  protected readonly expandedServiceId = signal<number | null>(null);
  protected readonly assignedIds = signal<Set<string>>(new Set());
  protected readonly drawerOpen = signal(false);
  protected readonly drawerCategory = signal('');

  protected readonly servicesByCategory = computed(() => {
    const map = new Map<string, ServiceItem[]>();
    for (const service of this.services.items()) {
      const list = map.get(service.category) ?? [];
      list.push(service);
      map.set(service.category, list);
    }
    return map;
  });

  constructor() {
    afterNextRender(() => {
      void Promise.allSettled([this.services.loadAll(), this.professionals.loadAllStaff()]);
    });
  }

  protected openNewService(category: string): void {
    this.drawerCategory.set(category);
    this.drawerOpen.set(true);
  }

  protected async toggleService(serviceId: number): Promise<void> {
    if (this.expandedServiceId() === serviceId) {
      this.expandedServiceId.set(null);
      return;
    }
    this.expandedServiceId.set(serviceId);
    this.assignedIds.set(new Set());
    try {
      const list = await this.services.getSpecialistsForService(serviceId);
      this.assignedIds.set(new Set(list.map((pro) => pro.id)));
    } catch (error) {
      this.notifications.show('Error al cargar especialistas', getApiErrorMessage(error));
    }
  }

  protected async toggleAssignment(serviceId: number, pro: SpecialistProfile): Promise<void> {
    const currentlyAssigned = this.assignedIds().has(pro.id);
    try {
      if (currentlyAssigned) {
        await this.services.unassignSpecialist(serviceId, pro.id);
        this.assignedIds.update((set) => {
          const next = new Set(set);
          next.delete(pro.id);
          return next;
        });
      } else {
        await this.services.assignSpecialist(serviceId, pro.id);
        this.assignedIds.update((set) => new Set([...set, pro.id]));
      }
    } catch (error) {
      this.notifications.show('Error al actualizar asignación', getApiErrorMessage(error));
    }
  }
}
