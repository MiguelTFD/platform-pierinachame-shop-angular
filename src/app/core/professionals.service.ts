import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { apiUrl, resolveMediaUrl } from './api.config';
import { buildImageFormData, buildMultipartWithImage } from './media';
import {
  CreateSpecialistRequest,
  PageResponse,
  RoleInfo,
  SpecialistProfile,
  UpdateOwnProfileRequest,
  UpdateSpecialistRequest,
  extractList,
  isEntityActive,
  specialistFullName,
} from './models';

@Injectable({ providedIn: 'root' })
export class ProfessionalsService {
  private readonly http = inject(HttpClient);

  readonly items = signal<SpecialistProfile[]>([]);
  readonly realmRoles = signal<RoleInfo[]>([]);
  readonly loading = signal(false);

  readonly activeItems = computed(() => this.items().filter((pro) => isEntityActive(pro)));

  async loadPublicSpecialists(): Promise<SpecialistProfile[]> {
    this.loading.set(true);
    try {
      const response = await firstValueFrom(
        this.http.get<SpecialistProfile[] | PageResponse<SpecialistProfile>>(apiUrl('/api/v1/profiles/specialists')),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  async loadAllStaff(pageNumber = 0, pageSize = 60): Promise<SpecialistProfile[]> {
    this.loading.set(true);
    try {
      const params = new HttpParams()
        .set('pageNumber', String(pageNumber))
        .set('pageSize', String(pageSize));
      const response = await firstValueFrom(
        this.http.get<SpecialistProfile[] | PageResponse<SpecialistProfile>>(apiUrl('/api/v1/profiles'), { params }),
      );
      const list = extractList(response);
      this.items.set(list);
      return list;
    } finally {
      this.loading.set(false);
    }
  }

  getPublicSpecialist(id: string): Promise<SpecialistProfile> {
    return firstValueFrom(this.http.get<SpecialistProfile>(apiUrl(`/api/v1/profiles/specialists/${id}`)));
  }

  async createSpecialist(payload: CreateSpecialistRequest, avatarFile?: File | null): Promise<SpecialistProfile> {
    const created = avatarFile
      ? await firstValueFrom(
          this.http.post<SpecialistProfile>(
            apiUrl('/api/v1/profiles/specialists/with-avatar'),
            buildMultipartWithImage(payload, avatarFile),
          ),
        )
      : await firstValueFrom(
          this.http.post<SpecialistProfile>(apiUrl('/api/v1/profiles/specialists'), payload),
        );
    this.items.update((list) => [...list, created]);
    return created;
  }

  async updateSpecialist(id: string, payload: UpdateSpecialistRequest): Promise<SpecialistProfile> {
    const updated = await firstValueFrom(
      this.http.put<SpecialistProfile>(apiUrl(`/api/v1/profiles/specialists/${id}`), payload),
    );
    this.items.update((list) => list.map((pro) => (pro.id === id ? { ...pro, ...updated } : pro)));
    return updated;
  }

  async uploadSpecialistAvatar(id: string, file: File): Promise<SpecialistProfile> {
    const updated = await firstValueFrom(
      this.http.post<SpecialistProfile>(
        apiUrl(`/api/v1/profiles/specialists/${id}/avatar`),
        buildImageFormData(file),
      ),
    );
    this.items.update((list) => list.map((pro) => (pro.id === id ? { ...pro, ...updated } : pro)));
    return updated;
  }

  async resetPassword(id: string, newPassword: string, temporary = false): Promise<void> {
    await firstValueFrom(
      this.http.put<void>(apiUrl(`/api/v1/profiles/specialists/${id}/password`), {
        newPassword,
        temporary,
      }),
    );
  }

  async loadRealmRoles(): Promise<RoleInfo[]> {
    const response = await firstValueFrom(
      this.http.get<RoleInfo[] | string[]>(apiUrl('/api/v1/profiles/roles')),
    );
    const list: RoleInfo[] = (response ?? []).map((item) =>
      typeof item === 'string' ? { name: item } : item);
    this.realmRoles.set(list);
    return list;
  }

  async createRealmRole(name: string, description = ''): Promise<RoleInfo> {
    const created = await firstValueFrom(
      this.http.post<RoleInfo>(apiUrl('/api/v1/profiles/roles'), { name, description }),
    );
    const normalized = created ?? { name, description };
    this.realmRoles.update((list) => [...list, normalized]);
    return normalized;
  }

  async getSpecialistRoles(id: string): Promise<string[]> {
    const response = await firstValueFrom(
      this.http.get<string[] | RoleInfo[]>(apiUrl(`/api/v1/profiles/specialists/${id}/roles`)),
    );
    return (response ?? []).map((item) => (typeof item === 'string' ? item : item.name));
  }

  async assignRoles(id: string, roles: string[]): Promise<void> {
    await firstValueFrom(
      this.http.post<void>(apiUrl(`/api/v1/profiles/specialists/${id}/roles`), { roles }),
    );
  }

  async removeRoles(id: string, roles: string[]): Promise<void> {
    await firstValueFrom(
      this.http.delete<void>(apiUrl(`/api/v1/profiles/specialists/${id}/roles`), {
        body: { roles },
      }),
    );
  }

  async updateOwnProfile(payload: UpdateOwnProfileRequest): Promise<SpecialistProfile> {
    return firstValueFrom(this.http.put<SpecialistProfile>(apiUrl('/api/v1/profiles/me'), payload));
  }

  async uploadOwnAvatar(file: File): Promise<SpecialistProfile> {
    return firstValueFrom(
      this.http.post<SpecialistProfile>(apiUrl('/api/v1/profiles/me/avatar'), buildImageFormData(file)),
    );
  }

  getById(id: string): SpecialistProfile | undefined {
    return this.items().find((pro) => pro.id === id);
  }

  getName(id: string): string {
    const pro = this.getById(id);
    return pro ? specialistFullName(pro) : 'Sin asignar';
  }

  avatarUrlOf(profile: Pick<SpecialistProfile, 'avatarUrl'> | null | undefined): string {
    return resolveMediaUrl(profile?.avatarUrl);
  }
}
