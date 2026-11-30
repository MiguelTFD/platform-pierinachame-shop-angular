import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl, resolveMediaUrl } from './api.config';
import { buildImageFormData, buildMultipartWithImage } from './media';
import {
  CreateServiceRequest,
  PageResponse,
  ServiceItem,
  SpecialistProfile,
  UpdateServiceRequest,
  extractList,
  isEntityActive,
} from './models';

@Injectable({ providedIn: 'root' })
export class ServicesService {
  private readonly http = inject(HttpClient);

  readonly items = signal<ServiceItem[]>([]);
  readonly loading = signal(false);

  readonly activeItems = computed(() => this.items().filter((service) => isEntityActive(service)));
  readonly categories = computed(() =>
    [...new Set(this.items().map((service) => service.category).filter(Boolean))].sort());

  async loadAll(category?: string): Promise<ServiceItem[]> {
    this.loading.set(true);
    try {
      let params = new HttpParams();
      if (category) params = params.set('category', category);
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
