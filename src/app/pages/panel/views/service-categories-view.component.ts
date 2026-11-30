import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { ServiceCategoryItem, isEntityActive } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ServicesService } from '../../../core/services.service';
import { CategoryDrawerComponent, CategoryFormSubmission } from '../drawers/category-drawer.component';

/** Admin CRUD view for Beauty Service Categories (/api/v1/services/categories + image uploads). */
@Component({
  standalone: true,
  selector: 'app-service-categories-view',
  imports: [CategoryDrawerComponent],
  template: `
    <div class="bar">
      <p>{{ services.serviceCategories().length }} categorías de servicios registradas.</p>
      <button class="btn-sm" type="button" (click)="openNew()">
        <i class="fa-solid fa-plus" aria-hidden="true"></i> Nueva categoría
      </button>
    </div>

    @if (services.serviceCategories().length) {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead>
            <tr>
              <th>Categoría</th>
              <th>Descripción</th>
              <th>Servicios</th>
              <th>Estado</th>
              <th><span class="sr">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            @for (category of services.serviceCategories(); track category.id) {
              @let photo = services.categoryImageUrlOf(category);
              <tr>
                <td data-label="Categoría">
                  <div class="service-cell">
                    @if (photo) {
                      <img class="service-thumb" [src]="photo" [alt]="category.name" loading="lazy">
                    } @else {
                      <span class="service-thumb empty-thumb" aria-hidden="true"><i class="fa-solid fa-layer-group"></i></span>
                    }
                    <div>
                      <b>{{ category.name }}</b>
                      <br><span class="mini">#{{ category.id }}</span>
                    </div>
                  </div>
                </td>
                <td data-label="Descripción">{{ category.description || '—' }}</td>
                <td data-label="Servicios">{{ serviceCountByCategory().get(category.id) ?? 0 }}</td>
                <td data-label="Estado">
                  <span class="tag" [class.on]="isActive(category)" [class.off]="!isActive(category)">
                    {{ isActive(category) ? 'Activa' : 'Inactiva' }}
                  </span>
                </td>
                <td class="acc">
                  <button class="btn-sm btn-ghost" type="button" (click)="openEdit(category)">
                    <i class="fa-solid fa-pen" aria-hidden="true"></i> Editar
                  </button>
                  <button class="btn-sm btn-ghost" type="button" (click)="toggleActive(category)">
                    {{ isActive(category) ? 'Desactivar' : 'Activar' }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty">
        <i class="fa-solid fa-layer-group" aria-hidden="true"></i>
        <h2>Aún no hay categorías de servicios</h2>
        <p>Crea tu primera categoría con “Nueva categoría” para agrupar tus servicios.</p>
      </div>
    }

    <app-category-drawer
      [open]="drawerOpen()"
      [title]="editing() ? 'Editar categoría de servicio' : 'Nueva categoría de servicio'"
      [saveLabel]="editing() ? 'Guardar cambios' : 'Crear categoría'"
      namePlaceholder="Ej. Uñas, Cejas, Cabello"
      [showDescription]="true"
      [initialName]="editing()?.name ?? ''"
      [initialDescription]="editing()?.description ?? ''"
      [initialImageUrl]="editing()?.imageUrl"
      [errorMessage]="drawerError()"
      (save)="saveCategory($event)"
      (close)="closeDrawer()" />
  `
})
export class ServiceCategoriesViewComponent {
  protected readonly services = inject(ServicesService);
  private readonly notifications = inject(NotificationsService);
  protected readonly isActive = isEntityActive;

  protected readonly drawerOpen = signal(false);
  protected readonly editing = signal<ServiceCategoryItem | null>(null);
  protected readonly drawerError = signal('');

  protected readonly serviceCountByCategory = computed(() => {
    const counts = new Map<number, number>();
    for (const service of this.services.items()) {
      if (service.categoryId != null) {
        counts.set(service.categoryId, (counts.get(service.categoryId) ?? 0) + 1);
      }
    }
    return counts;
  });

  constructor() {
    afterNextRender(() => {
      void Promise.allSettled([this.services.loadCategories(), this.services.loadAll()]);
    });
  }

  protected openNew(): void {
    this.editing.set(null);
    this.drawerError.set('');
    this.drawerOpen.set(true);
  }

  protected openEdit(category: ServiceCategoryItem): void {
    this.editing.set(category);
    this.drawerError.set('');
    this.drawerOpen.set(true);
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editing.set(null);
    this.drawerError.set('');
  }

  protected async saveCategory(submission: CategoryFormSubmission): Promise<void> {
    this.drawerError.set('');
    const current = this.editing();
    try {
      if (current) {
        await this.services.updateCategory(current.id, {
          name: submission.name,
          description: submission.description || undefined,
          imageUrl: submission.imageUrl,
        });
        if (submission.file) {
          await this.services.uploadCategoryImage(current.id, submission.file);
        }
      } else {
        await this.services.createCategory({
          name: submission.name,
          ...(submission.description ? { description: submission.description } : {}),
          ...(!submission.file && submission.imageUrl ? { imageUrl: submission.imageUrl } : {}),
        }, submission.file);
      }
      this.closeDrawer();
    } catch (error) {
      this.drawerError.set(getApiErrorMessage(error, 'No se pudo guardar la categoría de servicio.'));
    }
  }

  protected async toggleActive(category: ServiceCategoryItem): Promise<void> {
    const next = !isEntityActive(category);
    try {
      await this.services.setCategoryActive(category.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar categoría', getApiErrorMessage(error));
    }
  }
}
