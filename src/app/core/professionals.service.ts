import { Injectable, computed } from '@angular/core';
import { Collection } from './collection';
import { Professional } from './models';
import { DEFAULT_PROFESSIONALS } from '../data/users.data';

@Injectable({ providedIn: 'root' })
export class ProfessionalsService extends Collection<Professional> {
  readonly activeItems = computed(() => this.items().filter((professional) => professional.active));

  constructor() {
    super();
    this.init('pcProfessionals.v2', DEFAULT_PROFESSIONALS);
  }

  /** Active professionals handling the given category ('' = all) */
  byCategory(category: string): Professional[] {
    return this.activeItems().filter((professional) => !category || professional.categories.includes(category));
  }

  getName(id: string): string {
    return this.getById(id)?.name ?? 'Sin asignar';
  }

  nextId(): string {
    return this.nextCode('PRO', 1);
  }
}
