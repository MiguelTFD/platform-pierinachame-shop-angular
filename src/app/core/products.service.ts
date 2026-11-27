import { Injectable, computed } from '@angular/core';
import { Collection } from './collection';
import { Product } from './models';
import { DEFAULT_PRODUCTS } from '../data/users.data';

@Injectable({ providedIn: 'root' })
export class ProductsService extends Collection<Product> {
  readonly lowStock = computed(() => this.items().filter((product) => product.stock <= product.minStock));

  constructor() {
    super();
    this.init('pcProducts.v2', DEFAULT_PRODUCTS);
  }

  nextId(): string {
    return this.nextCode('PRD');
  }

  adjustStock(id: string, delta: number): void {
    const product = this.getById(id);
    if (product) this.update(id, { stock: Math.max(0, product.stock + delta) });
  }

  renameCategory(previousName: string, nextName: string): void {
    this.persist(this.items().map((product) =>
      product.category === previousName ? { ...product, category: nextName } : product));
  }
}
