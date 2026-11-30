import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl, resolveMediaUrl } from './api.config';
import { buildImageFormData, buildMultipartWithImage } from './media';
import {
  CreateServiceRequest,
  PageResponse,
  SaveServiceCategoryRequest,
  ServiceCategoryItem,
  ServiceItem,
  SpecialistProfile,
  UpdateServiceRequest,
  extractList,
  isEntityActive,
  serviceCategoryLabel,
} from './models';

@Injectable({ providedIn: 'root' })
export class ServicesService {
  private readonly http = inject(HttpClient);

  readonly items = signal<ServiceItem[]>([]);
  readonly serviceCategories = signal<ServiceCategoryItem[]>([]);
  readonly loading = signal(false);

  readonly activeItems = computed(() => this.items().filter((service) => isEntityActive(service)));
  readonly activeServiceCategories = computed(() =>
    this.serviceCategories().filter((category) => isEntityActive(category)));

  readonly categories = computed(() => {
    const names = [
      ...this.serviceCategories().map((category) => category.name),
      ...this.items().map((service) => serviceCategoryLabel(service)),
    ].filter((name) => name && name !== 'Sin categoría');
    return [...new Set(names)].sort();
  });

  /* ---------- Service Categories (/api/v1/services/categories) ---------- */

  async loadCategories(): Promise<ServiceCategoryItem[]> {
    const response = await firstValueFrom(
      this.http.get<ServiceCategoryItem[] | PageResponse<ServiceCategoryItem>>(
        apiUrl('/api/v1/services/categories'),
      ),
    );
    const list = extractList(response);
    this.serviceCategories.set(list);
    return list;
  }

  getCategoryById(categoryId: number): Promise<ServiceCategoryItem> {
    return firstValueFrom(
      this.http.get<ServiceCategoryItem>(apiUrl(`/api/v1/services/categories/${categoryId}`)),
    );
  }

  async createCategory(payload: SaveServiceCategoryRequest, imageFile?: File | null): Promise<ServiceCategoryItem> {
    const created = imageFile
      ? await firstValueFrom(
          this.http.post<ServiceCategoryItem>(
            apiUrl('/api/v1/services/categories/with-image'),
            buildMultipartWithImage(payload, imageFile),
          ),
        )
      : await firstValueFrom(
          this.http.post<ServiceCategoryItem>(apiUrl('/api/v1/services/categories'), payload),
        );
    this.serviceCategories.update((list) => [...list, created]);
    return created;
  }

  async updateCategory(categoryId: number, payload: SaveServiceCategoryRequest): Promise<ServiceCategoryItem> {
    const updated = await firstValueFrom(
      this.http.put<ServiceCategoryItem>(apiUrl(`/api/v1/services/categories/${categoryId}`), payload),
    );
    this.serviceCategories.update((list) =>
      list.map((category) => (category.id === categoryId ? { ...category, ...updated } : category)));
    return updated;
  }

  async uploadCategoryImage(categoryId: number, file: File): Promise<ServiceCategoryItem> {
    const updated = await firstValueFrom(
      this.http.post<ServiceCategoryItem>(
        apiUrl(`/api/v1/services/categories/${categoryId}/image`),
        buildImageFormData(file),
      ),
    );
    this.serviceCategories.update((list) =>
      list.map((category) => (category.id === categoryId ? { ...category, ...updated } : category)));
    return updated;
  }

  async setCategoryActive(categoryId: number, active: boolean): Promise<void> {
    const params = new HttpParams().set('active', String(active));
    await firstValueFrom(
      this.http.patch<void>(apiUrl(`/api/v1/services/categories/${categoryId}/active`), {}, { params }),
    );
    this.serviceCategories.update((list) =>
      list.map((category) => (category.id === categoryId ? { ...category, active, isActive: active } : category)));
  }

  categoryImageUrlOf(category: Pick<ServiceCategoryItem, 'imageUrl'> | null | undefined): string {
    return resolveMediaUrl(category?.imageUrl);
  }

  /* ---------- Beauty Services (/api/v1/services) ---------- */

  async loadAll(categoryId?: number | null): Promise<ServiceItem[]> {
    this.loading.set(true);
    try {
      let params = new HttpParams();
      if (categoryId != null) params = params.set('categoryId', String(categoryId));
      const response = await firstValueFrom(
        this.http.get<ServiceItem[] | PageResponse<ServiceItem>>(apiUrl('/api/v1/services'), { params }),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  getById(serviceId: number): Promise<ServiceItem> {
    return firstValueFrom(this.http.get<ServiceItem>(apiUrl(`/api/v1/services/${serviceId}`)));
  }

  async getSpecialistsForService(serviceId: number): Promise<SpecialistProfile[]> {
    const response = await firstValueFrom(
      this.http.get<SpecialistProfile[] | PageResponse<SpecialistProfile>>(
        apiUrl(`/api/v1/services/${serviceId}/specialists`),
      ),
    );
    return extractList(response);
  }

  async getBySpecialist(specialistId: string): Promise<ServiceItem[]> {
    const response = await firstValueFrom(
      this.http.get<ServiceItem[] | PageResponse<ServiceItem>>(
        apiUrl(`/api/v1/services/by-specialist/${specialistId}`),
      ),
    );
    return extractList(response);
  }

  async create(payload: CreateServiceRequest, imageFile?: File | null): Promise<ServiceItem> {
    const created = imageFile
      ? await firstValueFrom(
          this.http.post<ServiceItem>(
            apiUrl('/api/v1/services/with-image'),
            buildMultipartWithImage(payload, imageFile),
          ),
        )
      : await firstValueFrom(
          this.http.post<ServiceItem>(apiUrl('/api/v1/services'), payload),
        );
    this.items.update((list) => [...list, created]);
    return created;
  }

  async update(serviceId: number, payload: UpdateServiceRequest): Promise<ServiceItem> {
    const updated = await firstValueFrom(
      this.http.put<ServiceItem>(apiUrl(`/api/v1/services/${serviceId}`), payload),
    );
    this.items.update((list) =>
      list.map((service) => (service.id === serviceId ? { ...service, ...updated } : service)));
    return updated;
  }

  async uploadImage(serviceId: number, file: File): Promise<ServiceItem> {
    const updated = await firstValueFrom(
      this.http.post<ServiceItem>(apiUrl(`/api/v1/services/${serviceId}/image`), buildImageFormData(file)),
    );
    this.items.update((list) =>
      list.map((service) => (service.id === serviceId ? { ...service, ...updated } : service)));
    return updated;
  }

  imageUrlOf(service: Pick<ServiceItem, 'imageUrl'> | null | undefined): string {
    return resolveMediaUrl(service?.imageUrl);
  }

  async assignSpecialist(serviceId: number, specialistId: string): Promise<void> {
    await firstValueFrom(
      this.http.post<void>(apiUrl(`/api/v1/services/${serviceId}/specialists/${specialistId}`), {}),
    );
  }

  async unassignSpecialist(serviceId: number, specialistId: string): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(apiUrl(`/api/v1/services/${serviceId}/specialists/${specialistId}`)),
    );
  }

  async setActive(serviceId: number, active: boolean): Promise<void> {
    const params = new HttpParams().set('active', String(active));
    await firstValueFrom(
      this.http.patch<void>(apiUrl(`/api/v1/services/${serviceId}/active`), {}, { params }),
    );
    this.items.update((list) =>
      list.map((service) => (service.id === serviceId ? { ...service, active, isActive: active } : service)));
  }
}
