import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesService } from '../../../core/categories.service';
import { Product } from '../../../core/models';
import { ProductsService } from '../../../core/products.service';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Create or edit an inventory product. */
@Component({
  standalone: true,
  selector: 'app-product-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer [open]="open" [title]="product ? 'Editar producto' : 'Nuevo producto'" formId="product-form" (close)="close.emit()">
      <form id="product-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">
        <div class="f"><label for="d-name">Nombre</label><input id="d-name" formControlName="name" required maxlength="60"></div>
        <div class="row2">
          <div class="f"><label for="d-brand">Marca</label><input id="d-brand" formControlName="brand" maxlength="40"></div>
          <div class="f">
            <label for="d-category">Categoría</label>
            <select id="d-category" formControlName="category" required>
              <option value="">Elige</option>
              @for (category of categories.items(); track category) { <option [value]="category">{{ category }}</option> }
            </select>
          </div>
        </div>
        <div class="row2">
          <div class="f"><label for="d-price">Precio (S/)</label><input id="d-price" type="number" min="0" formControlName="price" required></div>
          <div class="f"><label for="d-stock">Stock</label><input id="d-stock" type="number" min="0" formControlName="stock" required></div>
        </div>
        <div class="f"><label for="d-min-stock">Avisar cuando queden (mínimo)</label><input id="d-min-stock" type="number" min="0" formControlName="minStock" required></div>
      </form>
    </app-drawer>
  `
})
export class ProductDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() product: Product | null = null;
  @Output() close = new EventEmitter<void>();

  protected readonly categories = inject(CategoriesService);
  private readonly products = inject(ProductsService);

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator]],
    brand: [''],
    category: ['', Validators.required],
    price: [0, [Validators.required, Validators.min(0)]],
    stock: [0, [Validators.required, Validators.min(0)]],
    minStock: [2, [Validators.required, Validators.min(0)]]
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    const current = this.product;
    this.form.reset({
      name: current?.name ?? '',
      brand: current?.brand ?? '',
      category: current?.category ?? '',
      price: current?.price ?? 0,
      stock: current?.stock ?? 0,
      minStock: current?.minStock ?? 2,
    });
  }

  protected save(): void {
    if (this.form.invalid) return;
    const values = this.form.getRawValue();
    const payload = {
      name: values.name.trim(),
      brand: values.brand.trim(),
      category: values.category,
      price: Number(values.price),
      stock: Number(values.stock),
      minStock: Number(values.minStock),
    };
    if (this.product) this.products.update(this.product.id, payload);
    else this.products.add({ id: this.products.nextId(), ...payload });
    this.close.emit();
  }
}
