import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl } from './api.config';
import { ClientProfile, ClientUpdateRequest, PageResponse, extractList } from './models';

@Injectable({ providedIn: 'root' })
export class ClientsService {
  private readonly http = inject(HttpClient);

  readonly items = signal<ClientProfile[]>([]);
  readonly loading = signal(false);

  getMe(): Promise<ClientProfile> {
    return firstValueFrom(this.http.get<ClientProfile>(apiUrl('/api/v1/clients/me')));
  }

  updateMe(payload: ClientUpdateRequest): Promise<ClientProfile> {
    return firstValueFrom(this.http.put<ClientProfile>(apiUrl('/api/v1/clients/me'), payload));
  }

  async loadAll(pageNumber = 0, pageSize = 60): Promise<ClientProfile[]> {
    this.loading.set(true);
    try {
      const params = new HttpParams()
        .set('pageNumber', String(pageNumber))
        .set('pageSize', String(pageSize));
      const response = await firstValueFrom(
        this.http.get<ClientProfile[] | PageResponse<ClientProfile>>(apiUrl('/api/v1/clients'), { params }),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  getById(id: number): Promise<ClientProfile> {
    return firstValueFrom(this.http.get<ClientProfile>(apiUrl(`/api/v1/clients/${id}`)));
  }

  async setActive(id: number, active: boolean): Promise<void> {
    const params = new HttpParams().set('active', String(active));
    await firstValueFrom(
      this.http.patch<void>(apiUrl(`/api/v1/clients/${id}/active`), {}, { params }),
    );
    this.items.update((list) =>
      list.map((client) => (client.id === id ? { ...client, active, isActive: active } : client)));
  }
}
