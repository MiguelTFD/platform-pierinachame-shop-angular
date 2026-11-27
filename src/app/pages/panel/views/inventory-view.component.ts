import { Component, computed, inject, signal } from '@angular/core';
import { formatCurrency } from '../../../core/format';
import { Product } from '../../../core/models';
import { ProductsService } from '../../../core/products.service';
import { readEventValue } from '../../../core/validators';
import { ProductDrawerComponent } from '../drawers/product-drawer.component';

/** Inventory management: add, edit, delete products and adjust stock levels. */
@Component({
  standalone: true,
  selector: 'app-inventory-view',
  imports: [ProductDrawerComponent],
  template: `
    <div class="bar">
      <input class="campo" type="search" placeholder="Buscar producto o marca" (input)="searchQuery.set(readValue($event))">
      <button class="btn-sm" type="button" (click)="openDrawer(null)"><i class="fa-solid fa-plus"></i> Agregar producto</button>
    </div>

    @if (products.lowStock().length) {
      <div class="alerta">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <div>
          <b>{{ products.lowStock().length }} productos con stock bajo</b>
          <span>{{ lowStockSummary() }}</span>
        </div>
      </div>
    }

    @if (filteredProducts().length) {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead><tr><th>Producto</th><th>Categoría</th><th>Precio</th><th>Stock</th><th>Mínimo</th><th>Estado</th><th>Ajustar stock</th><th><span class="sr">Acciones</span></th></tr></thead>
          <tbody>
            @for (product of filteredProducts(); track product.id) {
              <tr>
                <td data-label="Producto"><b>{{ product.name }}</b><br><span class="mini">{{ product.brand || '—' }} · {{ product.id }}</span></td>
                <td data-label="Categoría">{{ product.category || 'Sin categoría' }}</td>
                <td data-label="Precio">{{ formatCurrency(product.price) }}</td>
                <td data-label="Stock"><b class="stock-num">{{ product.stock }}</b></td>
                <td data-label="Mínimo">{{ product.minStock }}</td>
                <td data-label="Estado"><span class="tag" [class.on]="product.stock > product.minStock" [class.off]="product.stock <= product.minStock">{{ product.stock > product.minStock ? 'OK' : 'Bajo' }}</span></td>
                <td data-label="Ajustar stock" class="ajuste">
                  <button class="icon-btn" type="button" [attr.aria-label]="'Restar 1 a ' + product.name" (click)="products.adjustStock(product.id, -1)">
                    <i class="fa-solid fa-minus"></i>
                  </button>
                  <input class="campo mini-num" type="number" min="1" value="1" #qtyInput [attr.aria-label]="'Cantidad para ' + product.name">
                  <button class="icon-btn" type="button" [attr.aria-label]="'Sumar a ' + product.name" (click)="addStock(product, qtyInput.value)">
                    <i class="fa-solid fa-plus"></i>
                  </button>
                </td>
                <td class="acc">
                  <button class="icon-btn" type="button" [attr.aria-label]="'Editar ' + product.name" (click)="openDrawer(product)"><i class="fa-solid fa-pen"></i></button>
                  <button class="icon-btn" type="button" [attr.aria-label]="'Eliminar ' + product.name" (click)="remove(product)"><i class="fa-regular fa-trash-can"></i></button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="empty"><i class="fa-solid fa-box-open"></i><h2>Sin productos</h2><p>Agrega uno con “Agregar producto”.</p></div>
    }

    <app-product-drawer [open]="drawerOpen()" [product]="selectedProduct()" (close)="drawerOpen.set(false)" />
  `
})
export class InventoryViewComponent {
  protected readonly products = inject(ProductsService);
  protected readonly formatCurrency = formatCurrency;
  protected readonly readValue = readEventValue;

  protected readonly searchQuery = signal('');
  protected readonly drawerOpen = signal(false);
  protected readonly selectedProduct = signal<Product | null>(null);

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.products.items().filter((item) =>
      !query || item.name.toLowerCase().includes(query) || item.brand.toLowerCase().includes(query));
  });

  protected readonly lowStockSummary = computed(() =>
    this.products.lowStock().map((item) => `${item.name} (${item.stock})`).join(' · '));

  protected addStock(product: Product, rawQuantity: string): void {
    const quantity = Math.floor(Number(rawQuantity));
    if (quantity > 0) this.products.adjustStock(product.id, quantity);
  }

  protected openDrawer(product: Product | null): void {
    this.selectedProduct.set(product);
    this.drawerOpen.set(true);
  }

  protected remove(product: Product): void {
    if (window.confirm(`¿Eliminar "${product.name}" del inventario?`)) this.products.remove(product.id);
  }
}
