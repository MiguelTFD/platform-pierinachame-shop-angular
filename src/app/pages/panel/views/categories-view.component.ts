import { Component, computed, inject, signal } from '@angular/core';
import { CategoriesService } from '../../../core/categories.service';
import { formatCurrency } from '../../../core/format';
import { Professional, ServiceItem } from '../../../core/models';
import { ProductsService } from '../../../core/products.service';
import { ProfessionalsService } from '../../../core/professionals.service';
import { ServicesService } from '../../../core/services.service';
import { readEventValue } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { ServiceDrawerComponent } from '../service-drawer/service-drawer.component';

/** Categories management with assigned professionals and services detail. */
@Component({
  standalone: true,
  selector: 'app-categories-view',
  imports: [AvatarComponent, ServiceDrawerComponent],
  template: `
    <form class="bar" (submit)="addCategory($event, newNameInput)">
      <div class="filtros">
        <input class="campo" #newNameInput placeholder="Nueva categoría (ej. Depilación)" maxlength="40" aria-label="Nombre de la nueva categoría">
        <button class="btn-sm" type="submit"><i class="fa-solid fa-plus"></i> Agregar categoría</button>
      </div>
      @if (feedbackMessage()) { <p class="form-aviso">{{ feedbackMessage() }}</p> }
    </form>

    <div class="cat-lista">
      @for (category of categories.items(); track category) {
        @let categoryServices = servicesByCategory().get(category) ?? [];
        @let categoryPros = professionalsByCategory().get(category) ?? [];
        @let categoryProductCount = productsByCategory().get(category) ?? 0;
        <article class="cat-card" [class.abierta]="expandedCategory() === category">
          <div class="cat-head">
            @if (renamingCategory() === category) {
              <form class="filtros" (submit)="saveName($event, category, renameInput)">
                <input class="campo" #renameInput [value]="category" maxlength="40" aria-label="Nuevo nombre">
                <button class="btn-sm" type="submit">Guardar</button>
                <button class="btn-sm btn-ghost" type="button" (click)="renamingCategory.set('')">Cancelar</button>
              </form>
            } @else {
              <button type="button" class="cat-titulo" (click)="toggleExpanded(category)" [attr.aria-expanded]="expandedCategory() === category">
                <h3>{{ category }}</h3>
                <span class="mini">{{ pluralize(categoryServices.length, 'servicio', 'servicios') }} ·
                  {{ pluralize(categoryPros.length, 'profesional', 'profesionales') }}</span>
              </button>
              <div class="cat-avatares">
                @for (pro of categoryPros; track pro.id) {
                  <app-avatar [name]="pro.name" [photo]="pro.photo" [size]="34" [attr.title]="pro.name" />
                }
              </div>
              <div class="card-acc">
                <button class="icon-btn" type="button" [attr.aria-label]="'Renombrar ' + category" (click)="renamingCategory.set(category)"><i class="fa-solid fa-pen"></i></button>
                <button class="icon-btn" type="button" [attr.aria-label]="'Eliminar ' + category" title="Eliminar categoría" (click)="requestRemove(category)">
                  <i class="fa-regular fa-trash-can"></i>
                </button>
                <button class="icon-btn" type="button" [attr.aria-label]="(expandedCategory() === category ? 'Cerrar ' : 'Ver detalle de ') + category" (click)="toggleExpanded(category)">
                  <i class="fa-solid" [class.fa-chevron-down]="expandedCategory() !== category" [class.fa-chevron-up]="expandedCategory() === category"></i>
                </button>
              </div>
            }
          </div>

          @if (deletingCategory() === category) {
            <div class="cat-borrar">
              <p><b>"{{ category }}" tiene {{ associatedSummary(categoryServices.length, categoryProductCount) }}.</b> ¿Qué hacemos con ellos?</p>
              <div class="filtros">
                <select class="campo" (change)="moveTarget.set(readValue($event))" aria-label="Mover a la categoría">
                  <option value="">Elige a qué categoría moverlos</option>
                  @for (other of categories.items(); track other) {
                    @if (other !== category) { <option [value]="other">{{ other }}</option> }
                  }
                </select>
                <button class="btn-sm" type="button" [disabled]="!moveTarget()" (click)="confirmRemove(category, moveTarget())">
                  Mover y eliminar categoría
                </button>
              </div>
              <div class="filtros">
                <button class="btn-sm btn-peligro" type="button" (click)="confirmRemove(category, '')">Borrar todo</button>
                <button class="btn-sm btn-ghost" type="button" (click)="deletingCategory.set('')">Cancelar</button>
              </div>
            </div>
          }

          @if (expandedCategory() === category) {
            <div class="cat-detalle">
              <h4>¿Quién la atiende?</h4>
              <div class="cat-grid">
                @for (pro of professionals.items(); track pro.id) {
                  @let assigned = pro.categories.includes(category);
                  <label class="cat-op" [class.on]="assigned">
                    <input type="checkbox" [checked]="assigned" (change)="toggleProfessional(pro, category)">
                    <span class="cat-caja" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                    <span class="cat-txt fila-avatar"><app-avatar [name]="pro.name" [photo]="pro.photo" [size]="26" />{{ pro.name }}</span>
                    <span class="cat-si" aria-hidden="true">{{ assigned ? 'Sí' : 'No' }}</span>
                  </label>
                }
              </div>

              <div class="cat-sub">
                <h4>Servicios</h4>
                <button class="btn-sm btn-ghost" type="button" (click)="openServiceDrawer(null, category)"><i class="fa-solid fa-plus"></i> Agregar servicio</button>
              </div>
              @for (service of categoryServices; track service.id) {
                <div class="cat-servicio">
                  <div>
                    <b>{{ service.name }}</b>
                    <span class="mini">{{ service.duration }} min · {{ formatCurrency(service.price) }}{{ service.description ? ' · ' + service.description : '' }}</span>
                  </div>
                  <span class="tag" [class.on]="service.active" [class.off]="!service.active">{{ service.active ? 'Activo' : 'Inactivo' }}</span>
                  <button class="icon-btn" type="button" [attr.aria-label]="'Editar ' + service.name" (click)="openServiceDrawer(service, category)"><i class="fa-solid fa-pen"></i></button>
                </div>
              } @empty {
                <p class="mini">Esta categoría aún no tiene servicios. Agrégalos con el botón de arriba.</p>
              }
            </div>
          }
        </article>
      }
    </div>
    <p class="mini">Toca una categoría para ver sus servicios y marcar quién la atiende. Al renombrarla, se actualiza en todo el panel.</p>

    <app-service-drawer
      [open]="serviceDrawerOpen()"
      [service]="selectedService()"
      [code]="selectedService()?.id ?? services.nextId()"
      [initialCategory]="drawerCategory()"
      (save)="saveService($event)"
      (close)="serviceDrawerOpen.set(false)" />
  `
})
export class CategoriesViewComponent {
  protected readonly categories = inject(CategoriesService);
  protected readonly services = inject(ServicesService);
  protected readonly professionals = inject(ProfessionalsService);
  private readonly products = inject(ProductsService);
  protected readonly formatCurrency = formatCurrency;
  protected readonly readValue = readEventValue;

  protected readonly renamingCategory = signal('');
  protected readonly expandedCategory = signal('');
  protected readonly feedbackMessage = signal('');
  protected readonly deletingCategory = signal('');
  protected readonly moveTarget = signal('');

  protected readonly serviceDrawerOpen = signal(false);
  protected readonly selectedService = signal<ServiceItem | null>(null);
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

  protected readonly professionalsByCategory = computed(() => {
    const map = new Map<string, Professional[]>();
    for (const pro of this.professionals.items()) {
      for (const category of pro.categories) {
        const list = map.get(category) ?? [];
        list.push(pro);
        map.set(category, list);
      }
    }
    return map;
  });

  protected readonly productsByCategory = computed(() => {
    const map = new Map<string, number>();
    for (const product of this.products.items()) {
      map.set(product.category, (map.get(product.category) ?? 0) + 1);
    }
    return map;
  });

  protected pluralize(count: number, singular: string, plural: string): string {
    return `${count} ${count === 1 ? singular : plural}`;
  }

  protected associatedSummary(serviceCount: number, productCount: number): string {
    const parts: string[] = [];
    if (serviceCount) parts.push(this.pluralize(serviceCount, 'servicio', 'servicios'));
    if (productCount) parts.push(this.pluralize(productCount, 'producto', 'productos'));
    return parts.join(' y ');
  }

  protected toggleExpanded(category: string): void {
    this.expandedCategory.update((current) => (current === category ? '' : category));
  }

  protected toggleProfessional(pro: Professional, category: string): void {
    const categories = pro.categories.includes(category)
      ? pro.categories.filter((item) => item !== category)
      : [...pro.categories, category];
    this.professionals.update(pro.id, { categories });
  }

  protected addCategory(event: Event, input: HTMLInputElement): void {
    event.preventDefault();
    const added = this.categories.add(input.value);
    this.feedbackMessage.set(added ? '' : 'Escribe un nombre que no exista todavía.');
    if (added) {
      this.expandedCategory.set(input.value.trim());
      input.value = '';
    }
  }

  protected saveName(event: Event, previousName: string, input: HTMLInputElement): void {
    event.preventDefault();
    if (this.categories.rename(previousName, input.value)) {
      if (this.expandedCategory() === previousName) this.expandedCategory.set(input.value.trim());
      this.renamingCategory.set('');
      this.feedbackMessage.set('');
    } else {
      this.feedbackMessage.set('Ese nombre está vacío o ya existe.');
    }
  }

  protected requestRemove(category: string): void {
    const serviceCount = this.servicesByCategory().get(category)?.length ?? 0;
    const productCount = this.productsByCategory().get(category) ?? 0;
    if (serviceCount || productCount) {
      this.deletingCategory.set(category);
      this.moveTarget.set('');
      return;
    }
    if (window.confirm(`¿Eliminar la categoría "${category}"?`)) this.categories.remove(category);
  }

  protected confirmRemove(category: string, moveTo: string): void {
    const serviceCount = this.servicesByCategory().get(category)?.length ?? 0;
    if (!moveTo && !window.confirm(`Se borrarán "${category}" y sus ${serviceCount} servicios. ¿Continuar?`)) return;
    this.categories.remove(category, moveTo);
    if (moveTo) this.expandedCategory.set(moveTo);
    else if (this.expandedCategory() === category) this.expandedCategory.set('');
    this.deletingCategory.set('');
  }

  protected openServiceDrawer(service: ServiceItem | null, category: string): void {
    this.selectedService.set(service);
    this.drawerCategory.set(category);
    this.serviceDrawerOpen.set(true);
  }

  protected saveService(payload: Omit<ServiceItem, 'id'>): void {
    const current = this.selectedService();
    if (current) this.services.update(current.id, payload);
    else this.services.add({ id: this.services.nextId(), ...payload });
    this.serviceDrawerOpen.set(false);
  }
}
