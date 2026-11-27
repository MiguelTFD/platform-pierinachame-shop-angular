import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, inject, signal } from '@angular/core';
import { StorageService } from './storage.service';

export abstract class Collection<T extends { id: string }> {
  protected readonly storage = inject(StorageService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private storageKey = '';

  readonly items = signal<T[]>([]);

  /** Loads stored items or initializes from default seed data (evaluated lazily if a factory is passed). */
  protected init(key: string, fallback: T[] | (() => T[])): void {
    this.storageKey = key;
    const raw = this.storage.read<unknown>(key);
    const stored = Array.isArray(raw) ? (raw as T[]) : null;
    const initial = stored ?? (typeof fallback === 'function' ? fallback() : fallback);

    this.items.set(initial);
    if (!stored) this.storage.save(key, initial);

    if (this.isBrowser) {
      window.addEventListener('storage', (event) => {
        if (event.key !== key || !event.newValue) return;
        try {
          const parsed: unknown = JSON.parse(event.newValue);
          if (!Array.isArray(parsed)) return;
          const previous = this.items();
          const updated = parsed as T[];
          this.items.set(updated);
          this.onSync(previous, updated);
        } catch { /* ignore invalid payload */ }
      });
    }
  }

  protected onSync(_previous: T[], _updated: T[]): void { /* optional hook for subclasses */ }

  getById(id: string): T | undefined {
    return this.items().find((item) => item.id === id);
  }

  protected nextCode(prefix: string, digits = 3): string {
    const max = this.items().reduce(
      (highest, item) => Math.max(highest, parseInt(item.id.split('-')[1], 10) || 0),
      0,
    );
    return prefix + '-' + String(max + 1).padStart(digits, '0');
  }

  add(item: T): void {
    this.persist([...this.items(), item]);
  }

  update(id: string, changes: Partial<T>): void {
    this.persist(this.items().map((item) => (item.id === id ? { ...item, ...changes } : item)));
  }

  remove(id: string): void {
    this.persist(this.items().filter((item) => item.id !== id));
  }

  protected persist(updated: T[]): void {
    this.items.set(updated);
    this.storage.save(this.storageKey, updated);
  }
}
