import { TestBed } from '@angular/core/testing';
import { CategoriesService } from './categories.service';
import { ProductsService } from './products.service';
import { ProfessionalsService } from './professionals.service';
import { ServicesService } from './services.service';

describe('CategoriesService', () => {
  let categories: CategoriesService;
  let services: ServicesService;
  let products: ProductsService;
  let professionals: ProfessionalsService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    categories = TestBed.inject(CategoriesService);
    services = TestBed.inject(ServicesService);
    products = TestBed.inject(ProductsService);
    professionals = TestBed.inject(ProfessionalsService);
  });

  it('adds new categories and rejects empty or case-insensitive duplicates', () => {
    expect(categories.add('   ')).toBeFalse();
    expect(categories.add('manos y pies')).toBeFalse();
    expect(categories.add('Spa Capilar')).toBeTrue();
    expect(categories.items()).toContain('Spa Capilar');
  });

  it('renames category across services, products, and professionals', () => {
    expect(categories.rename('Manos y pies', 'Manicure')).toBeTrue();

    expect(categories.items()).toContain('Manicure');
    expect(categories.items()).not.toContain('Manos y pies');
    expect(services.items().some((s) => s.category === 'Manos y pies')).toBeFalse();
    expect(services.items().some((s) => s.category === 'Manicure')).toBeTrue();
    expect(products.items().some((p) => p.category === 'Manos y pies')).toBeFalse();
    expect(professionals.items().some((p) => p.categories.includes('Manos y pies'))).toBeFalse();
  });

  it('moves services and products to target category when removing with moveTo', () => {
    const handsCount = services.items().filter((s) => s.category === 'Manos y pies').length;
    const hairCount = services.items().filter((s) => s.category === 'Cabello').length;

    categories.remove('Manos y pies', 'Cabello');

    expect(categories.items()).not.toContain('Manos y pies');
    expect(services.items().filter((s) => s.category === 'Cabello').length).toBe(hairCount + handsCount);
    expect(products.items().some((p) => p.category === 'Manos y pies')).toBeFalse();
    expect(professionals.items().some((p) => p.categories.includes('Manos y pies'))).toBeFalse();
  });

  it('deletes services and uncategorizes products without orphans when removing without target', () => {
    const productCountBefore = products.items().length;
    categories.remove('Manos y pies');

    expect(categories.items()).not.toContain('Manos y pies');
    expect(services.items().some((s) => s.category === 'Manos y pies')).toBeFalse();
    expect(products.items().length).toBe(productCountBefore);
    expect(products.items().some((p) => p.category === 'Manos y pies')).toBeFalse();
  });
});
