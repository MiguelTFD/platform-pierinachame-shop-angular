import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from './api.config';
import { ProductsService } from './products.service';

describe('ProductsService (Products, Brands, Categories)', () => {
  let service: ProductsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ProductsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('creates, updates, and toggles brands via /api/v1/catalog/brands', async () => {
    const createPromise = service.createBrand({ name: 'OPI', description: 'Esmaltes' });
    const createReq = httpMock.expectOne(apiUrl('/api/v1/catalog/brands'));
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ name: 'OPI', description: 'Esmaltes' });
    createReq.flush({ id: 1, name: 'OPI', description: 'Esmaltes', isActive: true });
    await createPromise;
    expect(service.activeBrands().length).toBe(1);

    const updatePromise = service.updateBrand(1, { name: 'OPI Pro' });
    const updateReq = httpMock.expectOne(apiUrl('/api/v1/catalog/brands/1'));
    expect(updateReq.request.method).toBe('PUT');
    updateReq.flush({ id: 1, name: 'OPI Pro', isActive: true });
    await updatePromise;
    expect(service.brands()[0].name).toBe('OPI Pro');

    const togglePromise = service.setBrandActive(1, false);
    const toggleReq = httpMock.expectOne(apiUrl('/api/v1/catalog/brands/1/active?active=false'));
    expect(toggleReq.request.method).toBe('PATCH');
    toggleReq.flush(null);
    await togglePromise;
    expect(service.activeBrands().length).toBe(0);
  });

  it('creates, updates, and toggles product categories via /api/v1/catalog/categories', async () => {
    const createPromise = service.createCategory({ name: 'Cuidado Capilar' });
    const createReq = httpMock.expectOne(apiUrl('/api/v1/catalog/categories'));
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 3, name: 'Cuidado Capilar', isActive: true });
    await createPromise;
    expect(service.activeCategories().length).toBe(1);

    const togglePromise = service.setCategoryActive(3, false);
    httpMock.expectOne(apiUrl('/api/v1/catalog/categories/3/active?active=false')).flush(null);
    await togglePromise;
    expect(service.activeCategories().length).toBe(0);
  });

  it('creates a catalog product using OpenAPI SkuPayload (skuCode, presentationName, currentPrice)', async () => {
    const promise = service.create({
      brandId: 1,
      name: 'Esmalte Gel',
      baseDescription: 'Larga duración',
      categoryIds: [3],
      skus: [{ skuCode: 'OPI-01', presentationName: 'Frasco 15 ml', currentPrice: 45 }],
    });

    const req = httpMock.expectOne(apiUrl('/api/v1/catalog/products'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body.skus).toEqual([
      { skuCode: 'OPI-01', presentationName: 'Frasco 15 ml', currentPrice: 45 },
    ]);
    req.flush({ id: 10, name: 'Esmalte Gel', brandName: 'OPI', startingPrice: 45 });

    const created = await promise;
    expect(created.id).toBe(10);
    expect(service.items().length).toBe(1);
  });
});
