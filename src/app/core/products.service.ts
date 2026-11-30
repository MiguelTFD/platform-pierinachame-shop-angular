import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl, resolveMediaUrl } from './api.config';
import { buildImageFormData, buildMultipartWithImage } from './media';
import {
  CatalogBrand,
  CatalogCategory,
  CatalogProduct,
  CreateCatalogProductRequest,
  PageResponse,
  SaveCatalogBrandRequest,
  SaveCatalogCategoryRequest,
  extractList,
  isEntityActive,
} from './models';

@Injectable({ providedIn: 'root' })
export class ProductsService {
  private readonly http = inject(HttpClient);

  readonly items = signal<CatalogProduct[]>([]);
  readonly brands = signal<CatalogBrand[]>([]);
  readonly categories = signal<CatalogCategory[]>([]);
  readonly loading = signal(false);

  readonly activeBrands = computed(() => this.brands().filter((brand) => isEntityActive(brand)));
  readonly activeCategories = computed(() => this.categories().filter((category) => isEntityActive(category)));

  /* ---------- Products ---------- */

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

  /* ---------- Brands ---------- */

  async loadBrands(pageNumber = 0, pageSize = 60): Promise<CatalogBrand[]> {
    const params = new HttpParams()
      .set('pageNumber', String(pageNumber))
      .set('pageSize', String(pageSize));
    const response = await firstValueFrom(
      this.http.get<CatalogBrand[] | PageResponse<CatalogBrand>>(
        apiUrl('/api/v1/catalog/brands'),
        { params },
      ),
    );
    const list = extractList(response);
    this.brands.set(list);
    return list;
  }

  async createBrand(payload: SaveCatalogBrandRequest): Promise<CatalogBrand> {
    const created = await firstValueFrom(
      this.http.post<CatalogBrand>(apiUrl('/api/v1/catalog/brands'), payload),
    );
    this.brands.update((list) => [...list, created]);
    return created;
  }

  async updateBrand(brandId: number, payload: SaveCatalogBrandRequest): Promise<CatalogBrand> {
    const updated = await firstValueFrom(
      this.http.put<CatalogBrand>(apiUrl(`/api/v1/catalog/brands/${brandId}`), payload),
    );
    this.brands.update((list) => list.map((brand) => (brand.id === brandId ? { ...brand, ...updated } : brand)));
    return updated;
  }

  async setBrandActive(brandId: number, active: boolean): Promise<void> {
    const params = new HttpParams().set('active', String(active));
    await firstValueFrom(
      this.http.patch<void>(apiUrl(`/api/v1/catalog/brands/${brandId}/active`), {}, { params }),
    );
    this.brands.update((list) =>
      list.map((brand) => (brand.id === brandId ? { ...brand, active, isActive: active } : brand)));
  }

  /* ---------- Product Categories ---------- */

  async loadCategories(pageNumber = 0, pageSize = 60): Promise<CatalogCategory[]> {
    const params = new HttpParams()
      .set('pageNumber', String(pageNumber))
      .set('pageSize', String(pageSize));
    const response = await firstValueFrom(
      this.http.get<CatalogCategory[] | PageResponse<CatalogCategory>>(
        apiUrl('/api/v1/catalog/categories'),
        { params },
      ),
    );
    const list = extractList(response);
    this.categories.set(list);
    return list;
  }

  async createCategory(payload: SaveCatalogCategoryRequest, imageFile?: File | null): Promise<CatalogCategory> {
    const created = imageFile
      ? await firstValueFrom(
          this.http.post<CatalogCategory>(
            apiUrl('/api/v1/catalog/categories/with-image'),
            buildMultipartWithImage(payload, imageFile),
          ),
        )
      : await firstValueFrom(
          this.http.post<CatalogCategory>(apiUrl('/api/v1/catalog/categories'), payload),
        );
    this.categories.update((list) => [...list, created]);
    return created;
  }

  async updateCategory(categoryId: number, payload: SaveCatalogCategoryRequest): Promise<CatalogCategory> {
    const updated = await firstValueFrom(
      this.http.put<CatalogCategory>(apiUrl(`/api/v1/catalog/categories/${categoryId}`), payload),
    );
    this.categories.update((list) =>
      list.map((category) => (category.id === categoryId ? { ...category, ...updated } : category)));
    return updated;
  }

  async uploadCategoryImage(categoryId: number, file: File): Promise<CatalogCategory> {
    const updated = await firstValueFrom(
      this.http.post<CatalogCategory>(
        apiUrl(`/api/v1/catalog/categories/${categoryId}/image`),
        buildImageFormData(file),
      ),
    );
    this.categories.update((list) =>
      list.map((category) => (category.id === categoryId ? { ...category, ...updated } : category)));
    return updated;
  }

  async setCategoryActive(categoryId: number, active: boolean): Promise<void> {
    const params = new HttpParams().set('active', String(active));
    await firstValueFrom(
      this.http.patch<void>(apiUrl(`/api/v1/catalog/categories/${categoryId}/active`), {}, { params }),
    );
    this.categories.update((list) =>
      list.map((category) => (category.id === categoryId ? { ...category, active, isActive: active } : category)));
  }

  categoryImageUrlOf(category: Pick<CatalogCategory, 'imageUrl'> | null | undefined): string {
    return resolveMediaUrl(category?.imageUrl);
  }
}
