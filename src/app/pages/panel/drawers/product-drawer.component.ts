import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { ProductsService } from '../../../core/products.service';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Create a retail catalog product via POST /api/v1/catalog/products. */
@Component({
  standalone: true,
  selector: 'app-product-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" title="Nuevo producto" formId="product-form" (close)="close.emit()">
      <form id="product-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        <div class="f"><label for="d-name">Nombre</label><input id="d-name" formControlName="name" required maxlength="80"></div>
        <div class="f"><label for="d-desc">Descripción base</label><textarea id="d-desc" formControlName="baseDescription" maxlength="250"></textarea></div>
        <div class="row2">
          <div class="f"><label for="d-brandId">ID de marca (brandId)</label><input id="d-brandId" type="number" min="1" formControlName="brandId" required></div>
          <div class="f"><label for="d-catId">ID de categoría</label><input id="d-catId" type="number" min="1" formControlName="categoryId" required></div>
        </div>
        <div class="row2">
          <div class="f"><label for="d-sku">Código SKU</label><input id="d-sku" formControlName="skuCode" required maxlength="40" placeholder="Ej. PRD-001"></div>
          <div class="f"><label for="d-price">Precio (S/)</label><input id="d-price" type="number" min="0" step="0.5" formControlName="price" required></div>
        </div>
        <div class="f"><label for="d-stock">Stock inicial</label><input id="d-stock" type="number" min="0" formControlName="stockQuantity" required></div>
        @if (errorMessage()) { <p class="form-aviso">{{ errorMessage() }}</p> }
      </form>
    </app-drawer>
  `
})
export class ProductDrawerComponent implements OnChanges {
  @Input() open = false;
  @Output() close = new EventEmitter<void>();

  private readonly products = inject(ProductsService);
  protected readonly errorMessage = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator]],
    baseDescription: [''],
    brandId: [1, [Validators.required, Validators.min(1)]],
    categoryId: [1, [Validators.required, Validators.min(1)]],
    skuCode: ['', [Validators.required, notBlankValidator]],
    price: [0, [Validators.required, Validators.min(0)]],
    stockQuantity: [1, [Validators.required, Validators.min(0)]],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    this.errorMessage.set('');
    this.form.reset({
      name: '',
      baseDescription: '',
      brandId: 1,
      categoryId: 1,
      skuCode: '',
      price: 0,
      stockQuantity: 1,
    });
  }

  protected async save(): Promise<void> {
    if (this.form.invalid) return;
    const v = this.form.getRawValue();
    this.errorMessage.set('');
    try {
      await this.products.create({
        brandId: Number(v.brandId),
        name: v.name.trim(),
        baseDescription: v.baseDescription.trim(),
        categoryIds: [Number(v.categoryId)],
        skus: [{
          skuCode: v.skuCode.trim(),
          price: Number(v.price),
          stockQuantity: Number(v.stockQuantity),
        }],
      });
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudo crear el producto.'));
    }
  }
}
