import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { getApiErrorMessage } from '../../../core/api-error';
import { formatCurrency } from '../../../core/format';
import { CatalogBrand, CatalogCategory, CatalogProduct, isEntityActive } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { ProductsService } from '../../../core/products.service';
import { readEventValue } from '../../../core/validators';
import { ProductDrawerComponent } from '../drawers/product-drawer.component';

type CatalogTab = 'products' | 'brands' | 'categories';

/** Retail catalog management: Products, Brands, and Product Categories CRUD. */
@Component({
  standalone: true,
  selector: 'app-inventory-view',
  imports: [ProductDrawerComponent],
  template: `
    <div class="filtro-chips" role="tablist" aria-label="Secciones de catálogo" style="margin-bottom:14px;">
      <button type="button" class="chip-filtro" role="tab" [class.on]="activeTab() === 'products'"
              [attr.aria-selected]="activeTab() === 'products'" (click)="activeTab.set('products')">
        Productos <span>{{ products.items().length }}</span>
      </button>
      <button type="button" class="chip-filtro" role="tab" [class.on]="activeTab() === 'brands'"
              [attr.aria-selected]="activeTab() === 'brands'" (click)="activeTab.set('brands')">
        Marcas <span>{{ products.brands().length }}</span>
      </button>
      <button type="button" class="chip-filtro" role="tab" [class.on]="activeTab() === 'categories'"
              [attr.aria-selected]="activeTab() === 'categories'" (click)="activeTab.set('categories')">
        Categorías de productos <span>{{ products.categories().length }}</span>
      </button>
    </div>

    @switch (activeTab()) {
      @case ('products') {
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
                      <button class="btn-sm btn-ghost" type="button" (click)="toggleProductActive(product)">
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
      }

      @case ('brands') {
        <form class="bar" (submit)="saveBrand($event, brandNameInput, brandDescInput)">
          <div class="filtros">
            <input class="campo" #brandNameInput [value]="editingBrand()?.name ?? ''" placeholder="Nombre de la marca (ej. OPI)" maxlength="60" required aria-label="Nombre de la marca">
            <input class="campo" #brandDescInput [value]="editingBrand()?.description ?? ''" placeholder="Descripción (opcional)" maxlength="160" aria-label="Descripción de la marca">
            <button class="btn-sm" type="submit">
              <i class="fa-solid" [class.fa-check]="!!editingBrand()" [class.fa-plus]="!editingBrand()"></i>
              {{ editingBrand() ? 'Actualizar marca' : 'Crear marca' }}
            </button>
            @if (editingBrand()) {
              <button class="btn-sm btn-ghost" type="button" (click)="editingBrand.set(null)">Cancelar</button>
            }
          </div>
        </form>

        @if (products.brands().length) {
          <div class="table-wrap">
            <table class="tabla-movil">
              <thead><tr><th>Marca</th><th>Descripción</th><th>Estado</th><th><span class="sr">Acciones</span></th></tr></thead>
              <tbody>
                @for (brand of products.brands(); track brand.id) {
                  <tr>
                    <td data-label="Marca"><b>{{ brand.name }}</b><br><span class="mini">#{{ brand.id }}</span></td>
                    <td data-label="Descripción">{{ brand.description || '—' }}</td>
                    <td data-label="Estado">
                      <span class="tag" [class.on]="isActive(brand)" [class.off]="!isActive(brand)">
                        {{ isActive(brand) ? 'Activa' : 'Inactiva' }}
                      </span>
                    </td>
                    <td class="acc">
                      <button class="icon-btn" type="button" [attr.aria-label]="'Editar marca ' + brand.name" (click)="editingBrand.set(brand)">
                        <i class="fa-solid fa-pen"></i>
                      </button>
                      <button class="btn-sm btn-ghost" type="button" (click)="toggleBrandActive(brand)">
                        {{ isActive(brand) ? 'Desactivar' : 'Activar' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="empty"><i class="fa-solid fa-tag"></i><h2>Sin marcas</h2><p>Crea una marca arriba para asignarla a tus productos.</p></div>
        }
      }

      @case ('categories') {
        <form class="bar" (submit)="saveCategory($event, catNameInput, catDescInput)">
          <div class="filtros">
            <input class="campo" #catNameInput [value]="editingCategory()?.name ?? ''" placeholder="Categoría de producto (ej. Cabello)" maxlength="60" required aria-label="Nombre de categoría">
            <input class="campo" #catDescInput [value]="editingCategory()?.description ?? ''" placeholder="Descripción (opcional)" maxlength="160" aria-label="Descripción de categoría">
            <button class="btn-sm" type="submit">
              <i class="fa-solid" [class.fa-check]="!!editingCategory()" [class.fa-plus]="!editingCategory()"></i>
              {{ editingCategory() ? 'Actualizar categoría' : 'Crear categoría' }}
            </button>
            @if (editingCategory()) {
              <button class="btn-sm btn-ghost" type="button" (click)="editingCategory.set(null)">Cancelar</button>
            }
          </div>
        </form>

        @if (products.categories().length) {
          <div class="table-wrap">
            <table class="tabla-movil">
              <thead><tr><th>Categoría</th><th>Descripción</th><th>Estado</th><th><span class="sr">Acciones</span></th></tr></thead>
              <tbody>
                @for (category of products.categories(); track category.id) {
                  <tr>
                    <td data-label="Categoría"><b>{{ category.name }}</b><br><span class="mini">#{{ category.id }}</span></td>
                    <td data-label="Descripción">{{ category.description || '—' }}</td>
                    <td data-label="Estado">
                      <span class="tag" [class.on]="isActive(category)" [class.off]="!isActive(category)">
                        {{ isActive(category) ? 'Activa' : 'Inactiva' }}
                      </span>
                    </td>
                    <td class="acc">
                      <button class="icon-btn" type="button" [attr.aria-label]="'Editar categoría ' + category.name" (click)="editingCategory.set(category)">
                        <i class="fa-solid fa-pen"></i>
                      </button>
                      <button class="btn-sm btn-ghost" type="button" (click)="toggleCategoryActive(category)">
                        {{ isActive(category) ? 'Desactivar' : 'Activar' }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <div class="empty"><i class="fa-solid fa-tags"></i><h2>Sin categorías de productos</h2><p>Crea una categoría arriba para organizar tus productos.</p></div>
        }
      }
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

  protected readonly activeTab = signal<CatalogTab>('products');
  protected readonly searchQuery = signal('');
  protected readonly drawerOpen = signal(false);
  protected readonly editingBrand = signal<CatalogBrand | null>(null);
  protected readonly editingCategory = signal<CatalogCategory | null>(null);

  protected readonly filteredProducts = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.products.items().filter((item) =>
      !query
      || item.name.toLowerCase().includes(query)
      || (item.brandName ?? '').toLowerCase().includes(query));
  });

  constructor() {
    afterNextRender(() => {
      void Promise.allSettled([
        this.products.loadAll(),
        this.products.loadBrands(),
        this.products.loadCategories(),
      ]);
    });
  }

  protected async toggleProductActive(product: CatalogProduct): Promise<void> {
    const next = !isEntityActive(product);
    try {
      await this.products.setActive(product.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar producto', getApiErrorMessage(error));
    }
  }

  protected async saveBrand(event: Event, nameInput: HTMLInputElement, descInput: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const name = nameInput.value.trim();
    const description = descInput.value.trim();
    if (!name) return;

    const editing = this.editingBrand();
    try {
      if (editing) {
        await this.products.updateBrand(editing.id, { name, ...(description ? { description } : {}) });
        this.editingBrand.set(null);
      } else {
        await this.products.createBrand({ name, ...(description ? { description } : {}) });
      }
      nameInput.value = '';
      descInput.value = '';
    } catch (error) {
      this.notifications.show('Error al guardar marca', getApiErrorMessage(error));
    }
  }

  protected async toggleBrandActive(brand: CatalogBrand): Promise<void> {
    const next = !isEntityActive(brand);
    try {
      await this.products.setBrandActive(brand.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar marca', getApiErrorMessage(error));
    }
  }

  protected async saveCategory(event: Event, nameInput: HTMLInputElement, descInput: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const name = nameInput.value.trim();
    const description = descInput.value.trim();
    if (!name) return;

    const editing = this.editingCategory();
    try {
      if (editing) {
        await this.products.updateCategory(editing.id, { name, ...(description ? { description } : {}) });
        this.editingCategory.set(null);
      } else {
        await this.products.createCategory({ name, ...(description ? { description } : {}) });
      }
      nameInput.value = '';
      descInput.value = '';
    } catch (error) {
      this.notifications.show('Error al guardar categoría', getApiErrorMessage(error));
    }
  }

  protected async toggleCategoryActive(category: CatalogCategory): Promise<void> {
    const next = !isEntityActive(category);
    try {
      await this.products.setCategoryActive(category.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar categoría', getApiErrorMessage(error));
    }
  }
}
