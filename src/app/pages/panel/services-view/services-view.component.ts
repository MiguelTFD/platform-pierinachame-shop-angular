import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { formatCurrency } from '../../../core/format';
import { ServiceItem, isEntityActive, serviceCategoryLabel } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ServicesService } from '../../../core/services.service';
import { readEventValue } from '../../../core/validators';
import { ServiceDrawerComponent } from '../service-drawer/service-drawer.component';

@Component({
  standalone: true,
  selector: 'app-services-view',
  imports: [ServiceDrawerComponent],
  templateUrl: './services-view.component.html'
})
export class ServicesViewComponent {
  protected readonly services = inject(ServicesService);
  private readonly notifications = inject(NotificationsService);
  protected readonly formatCurrency = formatCurrency;
  protected readonly isActive = isEntityActive;
  protected readonly categoryLabel = serviceCategoryLabel;

  protected readonly selectedCategoryId = signal<number | null>(null);
  protected readonly drawerOpen = signal(false);
  protected readonly editingService = signal<ServiceItem | null>(null);

  protected readonly selectedCategoryName = computed(() => {
    const id = this.selectedCategoryId();
    if (id == null) return '';
    return this.services.serviceCategories().find((cat) => cat.id === id)?.name ?? '';
  });

  protected readonly categoryCounts = computed(() => {
    const counts = new Map<number, number>();
    for (const service of this.services.items()) {
      if (service.categoryId != null) {
        counts.set(service.categoryId, (counts.get(service.categoryId) ?? 0) + 1);
      }
    }
    return counts;
  });

  protected readonly filteredServices = computed(() => {
    const categoryId = this.selectedCategoryId();
    return this.services.items().filter((service) => categoryId == null || service.categoryId === categoryId);
  });

  constructor() {
    afterNextRender(() => {
      void Promise.allSettled([this.services.loadCategories(), this.services.loadAll()]);
    });
  }

  protected onCategoryFilterChange(event: Event): void {
    const raw = readEventValue(event);
    this.selectedCategoryId.set(raw ? Number(raw) : null);
  }

  protected openNew(): void {
    this.editingService.set(null);
    this.drawerOpen.set(true);
  }

  protected openEdit(service: ServiceItem): void {
    this.editingService.set(service);
    this.drawerOpen.set(true);
  }

  protected closeDrawer(): void {
    this.drawerOpen.set(false);
    this.editingService.set(null);
  }

  protected async toggleActive(service: ServiceItem): Promise<void> {
    const next = !isEntityActive(service);
    try {
      await this.services.setActive(service.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar servicio', getApiErrorMessage(error));
    }
  }
}
