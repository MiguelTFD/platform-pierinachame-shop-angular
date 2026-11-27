import { Injectable, inject, signal } from '@angular/core';
import { ProductsService } from './products.service';
import { ProfessionalsService } from './professionals.service';
import { ServicesService } from './services.service';
import { StorageService } from './storage.service';
import { DEFAULT_CATEGORIES } from '../data/users.data';

@Injectable({ providedIn: 'root' })
export class CategoriesService {
  private readonly STORAGE_KEY = 'pcCategories.v2';
  private readonly storage = inject(StorageService);
  private readonly services = inject(ServicesService);
  private readonly products = inject(ProductsService);
  private readonly professionals = inject(ProfessionalsService);

  readonly items = signal<string[]>(this.loadInitial());

  add(name: string): boolean {
    const clean = name.trim();
    if (!clean || this.exists(clean)) return false;
    this.persist([...this.items(), clean]);
    return true;
  }

  rename(previousName: string, nextName: string): boolean {
    const clean = nextName.trim();
    if (!clean || (clean.toLowerCase() !== previousName.toLowerCase() && this.exists(clean))) return false;
    this.persist(this.items().map((category) => (category === previousName ? clean : category)));
    this.services.renameCategory(previousName, clean);
    this.products.renameCategory(previousName, clean);
    this.updateProfessionals(previousName, (categories) =>
      categories.map((category) => (category === previousName ? clean : category)));
    return true;
  }

  /**
   * Removes a category.
   * - If `moveTo` is provided, its services and products move to that category.
   * - Otherwise, its services are deleted and its products are uncategorized to preserve stock.
   * In both cases, the category is removed from any assigned professionals.
   */
  remove(name: string, moveTo = ''): void {
    if (moveTo) {
      this.services.renameCategory(name, moveTo);
      this.products.renameCategory(name, moveTo);
    } else {
      this.services.items()
        .filter((service) => service.category === name)
        .forEach((service) => this.services.remove(service.id));
      this.products.renameCategory(name, '');
    }

    this.updateProfessionals(name, (categories) => categories.filter((category) => category !== name));
    this.persist(this.items().filter((category) => category !== name));
  }

  private loadInitial(): string[] {
    const raw = this.storage.read<unknown>(this.STORAGE_KEY);
    return Array.isArray(raw) ? (raw as string[]) : DEFAULT_CATEGORIES;
  }

  private updateProfessionals(category: string, transform: (categories: string[]) => string[]): void {
    this.professionals.items().forEach((professional) => {
      if (professional.categories.includes(category)) {
        this.professionals.update(professional.id, { categories: transform(professional.categories) });
      }
    });
  }

  private exists(name: string): boolean {
    return this.items().some((category) => category.toLowerCase() === name.toLowerCase());
  }

  private persist(updated: string[]): void {
    this.items.set(updated);
    this.storage.save(this.STORAGE_KEY, updated);
  }
}
