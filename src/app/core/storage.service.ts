import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';

export type StorageKind = 'local' | 'session';

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  read<T>(key: string, kind: StorageKind = 'local'): T | null {
    if (!this.isBrowser) return null;
    try {
      const raw = this.getStore(kind).getItem(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  }

  save(key: string, value: unknown, kind: StorageKind = 'local'): void {
    if (!this.isBrowser) return;
    try {
      this.getStore(kind).setItem(key, JSON.stringify(value));
    } catch { /* browser storage unavailable */ }
  }

  remove(key: string, kind: StorageKind = 'local'): void {
    if (!this.isBrowser) return;
    try {
      this.getStore(kind).removeItem(key);
    } catch { /* ignore */ }
  }

  private getStore(kind: StorageKind): Storage {
    return kind === 'local' ? localStorage : sessionStorage;
  }
}
