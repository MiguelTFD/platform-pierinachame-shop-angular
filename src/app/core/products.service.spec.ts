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
    const createPromise = service.createBrand({ name: 'OPI' });
    const createReq = httpMock.expectOne(apiUrl('/api/v1/catalog/brands'));
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ name: 'OPI' });
    createReq.flush({ id: 1, name: 'OPI', isActive: true });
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

  it('creates, updates, uploads images, and toggles product categories via /api/v1/catalog/categories', async () => {
    const createPromise = service.createCategory({ name: 'Cuidado Capilar' });
    const createReq = httpMock.expectOne(apiUrl('/api/v1/catalog/categories'));
    expect(createReq.request.method).toBe('POST');
    createReq.flush({ id: 3, name: 'Cuidado Capilar', isActive: true });
    await createPromise;
    expect(service.activeCategories().length).toBe(1);

    const file = new File(['img'], 'esmaltes.webp', { type: 'image/webp' });
    const createWithImgPromise = service.createCategory({ name: 'Esmaltes' }, file);
    const withImgReq = httpMock.expectOne(apiUrl('/api/v1/catalog/categories/with-image'));
    expect(withImgReq.request.method).toBe('POST');
    const body = withImgReq.request.body as FormData;
    expect(JSON.parse(await (body.get('data') as Blob).text())).toEqual({ name: 'Esmaltes' });
    expect(body.get('file')).toBe(file);
    withImgReq.flush({ id: 4, name: 'Esmaltes', imageUrl: '/uploads/product-categories/esmaltes.webp', isActive: true });
    const createdWithImg = await createWithImgPromise;
    expect(service.categoryImageUrlOf(createdWithImg)).toBe(apiUrl('/uploads/product-categories/esmaltes.webp'));

    const replacement = new File(['png'], 'new.png', { type: 'image/png' });
    const uploadPromise = service.uploadCategoryImage(3, replacement);
    const uploadReq = httpMock.expectOne(apiUrl('/api/v1/catalog/categories/3/image'));
    expect(uploadReq.request.method).toBe('POST');
    expect((uploadReq.request.body as FormData).get('file')).toBe(replacement);
    uploadReq.flush({ id: 3, name: 'Cuidado Capilar', imageUrl: '/uploads/product-categories/new.png', isActive: true });
    await uploadPromise;
    expect(service.categories()[0].imageUrl).toBe('/uploads/product-categories/new.png');

    const togglePromise = service.setCategoryActive(3, false);
    httpMock.expectOne(apiUrl('/api/v1/catalog/categories/3/active?active=false')).flush(null);
    await togglePromise;
    expect(service.activeCategories().length).toBe(1);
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
