import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { formatCurrency } from '../../../core/format';
import { CatalogProduct, isEntityActive } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProductsService } from '../../../core/products.service';
import { readEventValue } from '../../../core/validators';
import { ProductDrawerComponent } from '../drawers/product-drawer.component';

/** Retail catalog products connected to /api/v1/catalog/products. */
@Component({
  standalone: true,
  selector: 'app-inventory-view',
  imports: [ProductDrawerComponent],
  template: `
    <div class="bar">
      <input class="campo" type="search" placeholder="Buscar producto o marca" (input)="searchQuery.set(readValue($event))">
      <button class="btn-sm" type="button" (click)="drawerOpen.set(true)"><i class="fa-solid fa-plus"></i> Agregar producto</button>
    </div>

    @if (filteredProducts().length) {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead><tr><th>Producto</th><th>Marca</th><th>Precio base</th><th>Estado</th><th><span class="sr">Acciones</span></th></tr></thead>
          <tbody>
            @for (product of filteredProducts(); track product.id) {
              <tr>
                <td data-label="Producto"><b>{{ product.name }}</b><br><span class="mini">#{{ product.id }}</span></td>
                <td data-label="Marca">{{ product.brandName || '—' }}</td>
                <td data-label="Precio base">{{ product.startingPrice !== undefined ? formatCurrency(product.startingPrice) : '—' }}</td>
                <td data-label="Estado">
                  <span class="tag" [class.on]="isActive(product)" [class.off]="!isActive(product)">
                    {{ isActive(product) ? 'Activo' : 'Inactivo' }}
                  </span>
                </td>
                <td class="acc">
                  <button class="btn-sm btn-ghost" type="button" (click)="toggleActive(product)">
                    {{ isActive(product) ? 'Ocultar' : 'Reactivar' }}
                  </button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty"><i class="fa-solid fa-box-open"></i><h2>Sin productos</h2><p>Agrega uno con “Agregar producto”.</p></div>
    }

    <app-product-drawer [open]="drawerOpen()" (close)="drawerOpen.set(false)" />
  `
})
export class InventoryViewComponent {
  protected readonly products = inject(ProductsService);
  private readonly notifications = inject(NotificationsService);
  protected readonly formatCurrency = formatCurrency;
  protected readonly readValue = readEventValue;
  protected readonly isActive = isEntityActive;

  protected readonly searchQuery = signal('');
  protected readonly drawerOpen = signal(false);

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.products.items().filter((item) =>
      !query
      || item.name.toLowerCase().includes(query)
      || (item.brandName ?? '').toLowerCase().includes(query));
  });

  constructor() {
    afterNextRender(() => void this.products.loadAll().catch(() => undefined));
  }

  protected async toggleActive(product: CatalogProduct): Promise<void> {
    const next = !isEntityActive(product);
    try {
      await this.products.setActive(product.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar producto', getApiErrorMessage(error));
    }
  }
}
