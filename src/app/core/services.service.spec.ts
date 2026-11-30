import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from './api.config';
import { ServicesService } from './services.service';

describe('ServicesService', () => {
  let service: ServicesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ServicesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('loads services filtered by categoryId and toggles active flag', async () => {
    const loadPromise = service.loadAll(1);
    httpMock.expectOne(apiUrl('/api/v1/services?categoryId=1')).flush([
      {
        id: 1,
        name: 'Manicure Gel',
        description: 'Gel',
        categoryId: 1,
        categoryName: 'Uñas',
        durationMinutes: 60,
        price: 80,
        isActive: true,
      },
    ]);
    await loadPromise;
    expect(service.items().length).toBe(1);
    expect(service.categories()).toEqual(['Uñas']);

    const togglePromise = service.setActive(1, false);
    const req = httpMock.expectOne(apiUrl('/api/v1/services/1/active?active=false'));
    expect(req.request.method).toBe('PATCH');
    req.flush(null);
    await togglePromise;
    expect(service.activeItems().length).toBe(0);
  });

  it('creates a service as JSON with categoryId when no image file is provided', async () => {
    const payload = {
      name: 'Pedicure Spa',
      description: 'Exfoliación e hidratación',
      categoryId: 1,
      durationMinutes: 50,
      price: 75,
    };
    const promise = service.create(payload);
    const req = httpMock.expectOne(apiUrl('/api/v1/services'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 2, ...payload, categoryName: 'Uñas', isActive: true });

    const created = await promise;
    expect(created.id).toBe(2);
    expect(service.items().map((s) => s.id)).toEqual([2]);
  });

  it('creates a service with multipart data + file via /with-image', async () => {
    const file = new File(['img-bytes'], 'manicure.webp', { type: 'image/webp' });
    const payload = {
      name: 'Manicure Gel',
      description: 'Limpieza y esmaltado',
      categoryId: 1,
      durationMinutes: 60,
      price: 80,
    };

    const promise = service.create(payload, file);
    const req = httpMock.expectOne(apiUrl('/api/v1/services/with-image'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body instanceof FormData).toBeTrue();

    const body = req.request.body as FormData;
    const dataPart = body.get('data') as Blob;
    expect(dataPart.type).toBe('application/json');
    expect(JSON.parse(await dataPart.text())).toEqual(payload);
    expect(body.get('file')).toBe(file);

    req.flush({ id: 3, ...payload, categoryName: 'Uñas', imageUrl: '/uploads/services/abc.webp', isActive: true });
    const created = await promise;
    expect(created.imageUrl).toBe('/uploads/services/abc.webp');
    expect(service.imageUrlOf(created)).toBe(apiUrl('/uploads/services/abc.webp'));
  });

  it('updates service metadata via PUT and replaces image via POST /{id}/image', async () => {
    service.items.set([
      {
        id: 10,
        name: 'Lifting',
        description: 'Original',
        categoryId: 2,
        categoryName: 'Pestañas',
        durationMinutes: 45,
        price: 90,
        isActive: true,
      },
    ]);

    const updatePayload = {
      name: 'Lifting Premium',
      description: 'Incluye tinte',
      categoryId: 2,
      durationMinutes: 60,
      price: 110,
      isActive: true,
    };
    const updatePromise = service.update(10, updatePayload);
    const putReq = httpMock.expectOne(apiUrl('/api/v1/services/10'));
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual(updatePayload);
    putReq.flush({ id: 10, ...updatePayload, categoryName: 'Pestañas' });
    await updatePromise;
    expect(service.items()[0].name).toBe('Lifting Premium');

    const file = new File(['png'], 'lifting.png', { type: 'image/png' });
    const uploadPromise = service.uploadImage(10, file);
    const uploadReq = httpMock.expectOne(apiUrl('/api/v1/services/10/image'));
    expect(uploadReq.request.method).toBe('POST');
    expect((uploadReq.request.body as FormData).get('file')).toBe(file);
    uploadReq.flush({ id: 10, ...updatePayload, categoryName: 'Pestañas', imageUrl: '/uploads/services/lifting.png' });

    const updated = await uploadPromise;
    expect(updated.imageUrl).toBe('/uploads/services/lifting.png');
    expect(service.items()[0].imageUrl).toBe('/uploads/services/lifting.png');
  });

  it('manages service categories CRUD including multipart image uploads', async () => {
    const loadPromise = service.loadCategories();
    httpMock.expectOne(apiUrl('/api/v1/services/categories')).flush([
      { id: 1, name: 'Uñas', description: 'Manicure', imageUrl: '/uploads/service-categories/unas.jpg', isActive: true },
    ]);
    await loadPromise;
    expect(service.activeServiceCategories().length).toBe(1);
    expect(service.categoryImageUrlOf(service.serviceCategories()[0])).toBe(
      apiUrl('/uploads/service-categories/unas.jpg'),
    );

    const file = new File(['img'], 'cejas.webp', { type: 'image/webp' });
    const createPromise = service.createCategory({ name: 'Cejas', description: 'Diseño' }, file);
    const createReq = httpMock.expectOne(apiUrl('/api/v1/services/categories/with-image'));
    expect(createReq.request.method).toBe('POST');
    const body = createReq.request.body as FormData;
    expect(JSON.parse(await (body.get('data') as Blob).text())).toEqual({ name: 'Cejas', description: 'Diseño' });
    expect(body.get('file')).toBe(file);
    createReq.flush({ id: 2, name: 'Cejas', description: 'Diseño', imageUrl: '/uploads/service-categories/cejas.webp', isActive: true });
    await createPromise;
    expect(service.serviceCategories().length).toBe(2);

    const updatePromise = service.updateCategory(2, { name: 'Cejas y Pestañas', description: 'Diseño y lifting' });
    const putReq = httpMock.expectOne(apiUrl('/api/v1/services/categories/2'));
    expect(putReq.request.method).toBe('PUT');
    putReq.flush({ id: 2, name: 'Cejas y Pestañas', description: 'Diseño y lifting', isActive: true });
    await updatePromise;
    expect(service.serviceCategories()[1].name).toBe('Cejas y Pestañas');

    const imgFile = new File(['png'], 'new.png', { type: 'image/png' });
    const uploadPromise = service.uploadCategoryImage(2, imgFile);
    const uploadReq = httpMock.expectOne(apiUrl('/api/v1/services/categories/2/image'));
    expect(uploadReq.request.method).toBe('POST');
    expect((uploadReq.request.body as FormData).get('file')).toBe(imgFile);
    uploadReq.flush({ id: 2, name: 'Cejas y Pestañas', imageUrl: '/uploads/service-categories/new.png', isActive: true });
    await uploadPromise;
    expect(service.serviceCategories()[1].imageUrl).toBe('/uploads/service-categories/new.png');

    const togglePromise = service.setCategoryActive(2, false);
    const patchReq = httpMock.expectOne(apiUrl('/api/v1/services/categories/2/active?active=false'));
    expect(patchReq.request.method).toBe('PATCH');
    patchReq.flush(null);
    await togglePromise;
    expect(service.activeServiceCategories().length).toBe(1);
  });

  it('resolves relative and absolute service image URLs', () => {
    expect(service.imageUrlOf({ imageUrl: '/uploads/services/pic.jpg' })).toBe(apiUrl('/uploads/services/pic.jpg'));
    expect(service.imageUrlOf({ imageUrl: 'https://cdn.example.com/pic.jpg' })).toBe('https://cdn.example.com/pic.jpg');
    expect(service.imageUrlOf({ imageUrl: null })).toBe('');
    expect(service.imageUrlOf(null)).toBe('');
  });
});
