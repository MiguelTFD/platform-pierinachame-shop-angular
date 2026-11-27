import { Component, computed, inject, signal } from '@angular/core';
import { CategoriesService } from '../../../core/categories.service';
import { formatCurrency } from '../../../core/format';
import { ServiceItem } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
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
  private readonly professionals = inject(ProfessionalsService);
  private readonly categories = inject(CategoriesService);
  protected readonly formatCurrency = formatCurrency;

  protected readonly selectedCategory = signal('');

  protected readonly filterOptions = computed(() => [
    { value: '', label: 'Todas', count: this.services.items().length },
    ...this.categories.items().map((category) => ({
      value: category,
      label: category,
      count: this.services.items().filter((service) => service.category === category).length,
    })),
  ]);

  protected readonly filteredServices = computed(() =>
    this.services.items().filter((service) => !this.selectedCategory() || service.category === this.selectedCategory()));

  protected readonly editingState = signal<ServiceItem | 'new' | null>(null);

  protected readonly drawerService = computed<ServiceItem | null>(() => {
    const state = this.editingState();
    return state && state !== 'new' ? state : null;
  });

  protected specialistsFor(category: string): string {
    return this.professionals.byCategory(category).map((pro) => pro.name.split(' ')[0]).join(', ') || '—';
  }

  protected openDrawer(service: ServiceItem | null): void {
    this.editingState.set(service ?? 'new');
  }

  protected save(payload: Omit<ServiceItem, 'id'>): void {
    const current = this.editingState();
    if (current && current !== 'new') this.services.update(current.id, payload);
    else this.services.add({ id: this.services.nextId(), ...payload });
    this.editingState.set(null);
  }

  protected remove(service: ServiceItem): void {
    if (window.confirm(`¿Eliminar "${service.name}"? Esta acción no se puede deshacer.`)) {
      this.services.remove(service.id);
    }
  }
}
