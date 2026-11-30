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

  it('loads services and toggles active flag', async () => {
    const loadPromise = service.loadAll();
    httpMock.expectOne(apiUrl('/api/v1/services')).flush([
      { id: 1, name: 'Manicure Gel', description: 'Gel', category: 'Uñas', durationMinutes: 60, price: 80, isActive: true },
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

  it('creates a service as JSON when no image file is provided', async () => {
    const payload = {
      name: 'Pedicure Spa',
      description: 'Exfoliación e hidratación',
      category: 'Uñas',
      durationMinutes: 50,
      price: 75,
    };
    const promise = service.create(payload);
    const req = httpMock.expectOne(apiUrl('/api/v1/services'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 2, ...payload, isActive: true });

    const created = await promise;
    expect(created.id).toBe(2);
    expect(service.items().map((s) => s.id)).toEqual([2]);
  });

  it('creates a service with multipart data + file via /with-image', async () => {
    const file = new File(['img-bytes'], 'manicure.webp', { type: 'image/webp' });
    const payload = {
      name: 'Manicure Gel',
      description: 'Limpieza y esmaltado',
      category: 'Uñas',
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

    req.flush({ id: 3, ...payload, imageUrl: '/uploads/services/abc.webp', isActive: true });
    const created = await promise;
    expect(created.imageUrl).toBe('/uploads/services/abc.webp');
    expect(service.imageUrlOf(created)).toBe(apiUrl('/uploads/services/abc.webp'));
  });

  it('updates service metadata via PUT and replaces image via POST /{id}/image', async () => {
    service.items.set([
      { id: 10, name: 'Lifting', description: 'Original', category: 'Pestañas', durationMinutes: 45, price: 90, isActive: true },
    ]);

    const updatePayload = {
      name: 'Lifting Premium',
      description: 'Incluye tinte',
      category: 'Pestañas',
      durationMinutes: 60,
      price: 110,
      isActive: true,
    };
    const updatePromise = service.update(10, updatePayload);
    const putReq = httpMock.expectOne(apiUrl('/api/v1/services/10'));
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual(updatePayload);
    putReq.flush({ id: 10, ...updatePayload });
    await updatePromise;
    expect(service.items()[0].name).toBe('Lifting Premium');

    const file = new File(['png'], 'lifting.png', { type: 'image/png' });
    const uploadPromise = service.uploadImage(10, file);
    const uploadReq = httpMock.expectOne(apiUrl('/api/v1/services/10/image'));
    expect(uploadReq.request.method).toBe('POST');
    expect((uploadReq.request.body as FormData).get('file')).toBe(file);
    uploadReq.flush({ id: 10, ...updatePayload, imageUrl: '/uploads/services/lifting.png' });

    const updated = await uploadPromise;
    expect(updated.imageUrl).toBe('/uploads/services/lifting.png');
    expect(service.items()[0].imageUrl).toBe('/uploads/services/lifting.png');
  });

  it('resolves relative and absolute service image URLs', () => {
    expect(service.imageUrlOf({ imageUrl: '/uploads/services/pic.jpg' })).toBe(apiUrl('/uploads/services/pic.jpg'));
    expect(service.imageUrlOf({ imageUrl: 'https://cdn.example.com/pic.jpg' })).toBe('https://cdn.example.com/pic.jpg');
    expect(service.imageUrlOf({ imageUrl: null })).toBe('');
    expect(service.imageUrlOf(null)).toBe('');
  });
});
