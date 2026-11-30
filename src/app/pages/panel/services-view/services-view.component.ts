import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { formatCurrency } from '../../../core/format';
import { ServiceItem, isEntityActive } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ServicesService } from '../../../core/services.service';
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

  protected readonly selectedCategory = signal('');
  protected readonly drawerOpen = signal(false);
  protected readonly editingService = signal<ServiceItem | null>(null);

  protected readonly filterOptions = computed(() => [
    { value: '', label: 'Todas', count: this.services.items().length },
    ...this.services.categories().map((category) => ({
      value: category,
      label: category,
      count: this.services.items().filter((service) => service.category === category).length,
    })),
  ]);

  protected readonly filteredServices = computed(() =>
    this.services.items().filter((service) => !this.selectedCategory() || service.category === this.selectedCategory()));

  constructor() {
    afterNextRender(() => void this.services.loadAll().catch(() => undefined));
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
