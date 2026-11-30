import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { FormArray, FormControl, FormGroup, NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { IMAGE_ACCEPT_ATTR, validateImageFile } from '../../../core/media';
import { ProductsService } from '../../../core/products.service';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

type SkuFormGroup = FormGroup<{
  skuCode: FormControl<string>;
  presentationName: FormControl<string>;
  currentPrice: FormControl<number>;
}>;

/**
 * Create a retail catalog product via POST /api/v1/catalog/products,
 * with inline Brand creation, inline Product Category creation, and multi-SKU support.
 */
@Component({
  standalone: true,
  selector: 'app-product-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" title="Nuevo producto" formId="product-form" (close)="close.emit()">
      <form id="product-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        <div class="f">
          <label for="d-name">Nombre del producto</label>
          <input id="d-name" formControlName="name" required maxlength="80" placeholder="Ej. Esmalte Semipermanente">
        </div>

        <div class="f">
          <label for="d-desc">Descripción base</label>
          <textarea id="d-desc" formControlName="baseDescription" maxlength="250" placeholder="Detalle general del producto"></textarea>
        </div>

        <!-- Brand selection + inline creation -->
        <div class="f">
          <div class="cat-sub" style="margin-bottom:6px;">
            <label for="d-brand">Marca</label>
            <button type="button" class="link-btn" (click)="showNewBrand.set(!showNewBrand())">
              {{ showNewBrand() ? 'Cancelar' : '+ Nueva marca' }}
            </button>
          </div>

          @if (products.activeBrands().length) {
            <select id="d-brand" formControlName="brandId" required>
              <option [ngValue]="0" disabled>Elige una marca</option>
              @for (brand of products.activeBrands(); track brand.id) {
                <option [ngValue]="brand.id">{{ brand.name }}</option>
              }
            </select>
          } @else {
            <input id="d-brand" type="number" min="1" formControlName="brandId" required placeholder="ID de marca">
          }

          @if (showNewBrand()) {
            <div class="panel-box" style="margin-top:8px; padding:12px;">
              <div class="f">
                <label for="new-brand-name">Nombre de la marca</label>
                <input id="new-brand-name" [formControl]="newBrandName" maxlength="100" placeholder="Ej. OPI, PhiBrows">
              </div>
              @if (brandError()) { <p class="form-aviso">{{ brandError() }}</p> }
              <button type="button" class="btn-sm" [disabled]="creatingBrand()" (click)="createBrandInline()">
                {{ creatingBrand() ? 'Creando…' : 'Guardar marca' }}
              </button>
            </div>
          }
        </div>

        <!-- Product Categories multi-select + inline creation -->
        <fieldset class="cat-opciones">
          <div class="cat-sub" style="margin-bottom:8px;">
            <legend style="margin:0;">Categorías del producto</legend>
            <button type="button" class="link-btn" (click)="showNewCategory.set(!showNewCategory())">
              {{ showNewCategory() ? 'Cancelar' : '+ Nueva categoría' }}
            </button>
          </div>

          @if (products.activeCategories().length) {
            <div class="cat-grid">
              @for (category of products.activeCategories(); track category.id) {
                @let selected = selectedCategoryIds().includes(category.id);
                <label class="cat-op" [class.on]="selected">
                  <input type="checkbox" [checked]="selected" (change)="toggleCategory(category.id)">
                  <span class="cat-caja" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                  <span class="cat-txt">{{ category.name }}</span>
                  <span class="cat-si" aria-hidden="true">{{ selected ? 'Sí' : 'No' }}</span>
                </label>
              }
            </div>
          } @else {
            <div class="f">
              <label for="d-cat-ids">IDs de categoría (separados por coma, opcional)</label>
              <input id="d-cat-ids" formControlName="manualCategoryIds" placeholder="Ej. 1, 2">
            </div>
          }

          @if (showNewCategory()) {
            <div class="panel-box" style="margin-top:8px; padding:12px;">
              <div class="f">
                <label for="new-cat-name">Nombre de la categoría</label>
                <input id="new-cat-name" [formControl]="newCategoryName" maxlength="100" placeholder="Ej. Esmaltes">
              </div>
              <div class="f">
                <label class="btn-sm btn-ghost foto-btn" style="width:fit-content;">
                  <i class="fa-solid fa-camera"></i> {{ newCategoryFileName() ? 'Cambiar foto' : 'Subir foto (opcional)' }}
                  <input type="file" [accept]="imageAccept" (change)="selectInlineCategoryPhoto($event)" hidden>
                </label>
                @if (newCategoryFileName()) { <span class="mini">{{ newCategoryFileName() }}</span> }
              </div>
              @if (categoryError()) { <p class="form-aviso">{{ categoryError() }}</p> }
              <button type="button" class="btn-sm" [disabled]="creatingCategory()" (click)="createCategoryInline()">
                {{ creatingCategory() ? 'Creando…' : 'Guardar categoría' }}
              </button>
            </div>
          }
        </fieldset>

        <!-- SKUs (SkuPayload: skuCode, presentationName, currentPrice) -->
        <fieldset class="cat-opciones" formArrayName="skus">
          <div class="cat-sub" style="margin-bottom:8px;">
            <legend style="margin:0;">Presentaciones / SKUs</legend>
            <button type="button" class="link-btn" (click)="addSku()">+ Agregar SKU</button>
          </div>

          @for (sku of skusArray.controls; track $index; let i = $index) {
            <div [formGroupName]="i" class="panel-box" style="padding:12px; margin-bottom:8px;">
              <div class="row2">
                <div class="f">
                  <label [for]="'sku-code-' + i">Código SKU</label>
                  <input [id]="'sku-code-' + i" formControlName="skuCode" required maxlength="40" placeholder="Ej. OPI-RED-15ML">
                </div>
                <div class="f">
                  <label [for]="'sku-price-' + i">Precio (S/)</label>
                  <input [id]="'sku-price-' + i" type="number" min="0" step="0.5" formControlName="currentPrice" required>
                </div>
              </div>
              <div class="f">
                <label [for]="'sku-pres-' + i">Presentación</label>
                <input [id]="'sku-pres-' + i" formControlName="presentationName" required maxlength="60" placeholder="Ej. Frasco 15 ml">
              </div>
              @if (skusArray.length > 1) {
                <button type="button" class="link-btn" (click)="removeSku(i)">Quitar presentación</button>
              }
            </div>
          }
        </fieldset>

        @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
      </form>
    </app-drawer>
  `
})
export class ProductDrawerComponent implements OnChanges {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly products = inject(ProductsService);

  protected readonly selectedCategoryIds = signal<number[]>([]);
  protected readonly showNewBrand = signal(false);
  protected readonly creatingBrand = signal(false);
  protected readonly brandError = signal('');
  protected readonly showNewCategory = signal(false);
  protected readonly creatingCategory = signal(false);
  protected readonly categoryError = signal('');
  protected readonly errorMessage = signal('');

  protected readonly imageAccept = IMAGE_ACCEPT_ATTR;
  protected readonly newCategoryFileName = signal('');
  private newCategoryFile: File | null = null;

  protected readonly newBrandName = this.fb.control('', [Validators.required, notBlankValidator]);
  protected readonly newCategoryName = this.fb.control('', [Validators.required, notBlankValidator]);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, notBlankValidator]],
    baseDescription: [''],
    brandId: [0, [Validators.required, Validators.min(1)]],
    manualCategoryIds: [''],
    skus: this.fb.array<SkuFormGroup>([this.createSkuGroup()]),
  });

  protected get skusArray(): FormArray<SkuFormGroup> {
    return this.form.controls.skus;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    this.errorMessage.set('');
    this.brandError.set('');
    this.categoryError.set('');
    this.showNewBrand.set(false);
    this.showNewCategory.set(false);
    this.selectedCategoryIds.set([]);
    this.newBrandName.reset('');
    this.newCategoryName.reset('');
    this.newCategoryFile = null;
    this.newCategoryFileName.set('');

    this.skusArray.clear();
    this.skusArray.push(this.createSkuGroup());
    this.form.patchValue({
      name: '',
      baseDescription: '',
      brandId: this.products.activeBrands()[0]?.id ?? 1,
      manualCategoryIds: '',
    });

    void this.loadDependencies();
  }

  protected addSku(): void {
    this.skusArray.push(this.createSkuGroup());
  }

  protected removeSku(index: number): void {
    if (this.skusArray.length > 1) this.skusArray.removeAt(index);
  }

  protected toggleCategory(categoryId: number): void {
    this.selectedCategoryIds.update((list) =>
      list.includes(categoryId) ? list.filter((id) => id !== categoryId) : [...list, categoryId]);
  }

  protected selectInlineCategoryPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const validationError = validateImageFile(file);
    if (validationError) {
      this.categoryError.set(validationError);
      return;
    }
    this.newCategoryFile = file;
    this.newCategoryFileName.set(file.name);
    this.categoryError.set('');
  }

  protected async createBrandInline(): Promise<void> {
    if (this.newBrandName.invalid) {
      this.brandError.set('Escribe el nombre de la marca.');
      return;
    }
    this.creatingBrand.set(true);
    this.brandError.set('');
    try {
      const created = await this.products.createBrand({
        name: this.newBrandName.value.trim(),
      });
      this.form.controls.brandId.setValue(created.id);
      this.newBrandName.reset('');
      this.showNewBrand.set(false);
    } catch (error) {
      this.brandError.set(getApiErrorMessage(error, 'No se pudo crear la marca.'));
    } finally {
      this.creatingBrand.set(false);
    }
  }

  protected async createCategoryInline(): Promise<void> {
    if (this.newCategoryName.invalid) {
      this.categoryError.set('Escribe el nombre de la categoría.');
      return;
    }
    this.creatingCategory.set(true);
    this.categoryError.set('');
    try {
      const created = await this.products.createCategory(
        { name: this.newCategoryName.value.trim() },
        this.newCategoryFile,
      );
      this.selectedCategoryIds.update((list) =>
        list.includes(created.id) ? list : [...list, created.id]);
      this.newCategoryName.reset('');
      this.newCategoryFile = null;
      this.newCategoryFileName.set('');
      this.showNewCategory.set(false);
    } catch (error) {
      this.categoryError.set(getApiErrorMessage(error, 'No se pudo crear la categoría de producto.'));
    } finally {
      this.creatingCategory.set(false);
    }
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const categoryIds = this.products.activeCategories().length
      ? this.selectedCategoryIds()
      : v.manualCategoryIds
          .split(',')
          .map((part) => Number(part.trim()))
          .filter((id) => Number.isInteger(id) && id > 0);

    this.errorMessage.set('');
    try {
      await this.products.create({
        brandId: Number(v.brandId),
        name: v.name.trim(),
        baseDescription: v.baseDescription.trim(),
        categoryIds,
        skus: v.skus.map((sku) => ({
          skuCode: sku.skuCode.trim(),
          presentationName: sku.presentationName.trim(),
          currentPrice: Number(sku.currentPrice),
        })),
      });
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudo crear el producto.'));
    }
  }

  private createSkuGroup(): SkuFormGroup {
    return this.fb.group({
      skuCode: ['', [Validators.required, notBlankValidator]],
      presentationName: ['', [Validators.required, notBlankValidator]],
      currentPrice: [0, [Validators.required, Validators.min(0)]],
    });
  }

  private async loadDependencies(): Promise<void> {
    const [brandsResult] = await Promise.allSettled([
      this.products.loadBrands(),
      this.products.loadCategories(),
    ]);
    if (brandsResult.status === 'fulfilled' && brandsResult.value.length) {
      const firstActive = this.products.activeBrands()[0];
      if (firstActive) this.form.controls.brandId.setValue(firstActive.id);
    }
  }
}
