import { Injectable, computed } from '@angular/core';
import { Collection } from './collection';
import { ServiceItem } from './models';
import { DEFAULT_SERVICES } from '../data/users.data';

@Injectable({ providedIn: 'root' })
export class ServicesService extends Collection<ServiceItem> {
  readonly activeItems = computed(() => this.items().filter((service) => service.active));

  constructor() {
    super();
    this.init('pcServices.v3', DEFAULT_SERVICES);
  }

  nextId(): string {
    return this.nextCode('SRV');
  }

  findByName(name: string): ServiceItem | undefined {
    return this.items().find((service) => service.name === name);
  }

  renameCategory(previousName: string, nextName: string): void {
    this.persist(this.items().map((service) =>
      service.category === previousName ? { ...service, category: nextName } : service));
  }
}
