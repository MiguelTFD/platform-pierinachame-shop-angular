import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from './api.config';
import {
  CatalogProduct,
  CreateCatalogProductRequest,
  PageResponse,
  extractList,
} from './models';

@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly http = inject(HttpClient);

  readonly items = signal<CatalogProduct[]>([]);
  readonly loading = signal(false);

  async loadAll(pageNumber = 0, pageSize = 60): Promise<CatalogProduct[]> {
    this.loading.set(true);
    try {
      const params = new HttpParams()
        .set('pageNumber', String(pageNumber))
        .set('pageSize', String(pageSize));
      const response = await firstValueFrom(
        this.http.get<CatalogProduct[] | PageResponse<CatalogProduct>>(
          apiUrl('/api/v1/catalog/products'),
          { params },
        ),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  async create(payload: CreateCatalogProductRequest): Promise<CatalogProduct> {
    const created = await firstValueFrom(
      this.http.post<CatalogProduct>(apiUrl('/api/v1/catalog/products'), payload),
    );
    this.items.update((list) => [...list, created]);
    return created;
  }

  async setActive(productId: number, active: boolean): Promise<void> {
    const params = new HttpParams().set('active', String(active));
    await firstValueFrom(
      this.http.patch<void>(apiUrl(`/api/v1/catalog/products/${productId}/active`), {}, { params }),
    );
    this.items.update((list) =>
      list.map((product) => (product.id === productId ? { ...product, active, isActive: active } : product)));
  }
}
