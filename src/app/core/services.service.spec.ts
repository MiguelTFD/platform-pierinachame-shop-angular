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

  it('loads services, creates a new service, and toggles active flag', async () => {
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
});
