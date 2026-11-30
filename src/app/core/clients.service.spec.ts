import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from './api.config';
import { ClientsService } from './clients.service';

describe('ClientsService', () => {
  let service: ClientsService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(ClientsService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('registers a client as admin and toggles active status', async () => {
    const registerPromise = service.registerAsAdmin({
      firstName: 'Carla',
      lastName: 'Ruiz',
      address: 'Av. Primavera 123',
      phoneNumber: '999888777',
      email: 'CARLA@EXAMPLE.COM',
      password: 'Password123',
    });

    const regReq = httpMock.expectOne(apiUrl('/api/v1/auth/register'));
    expect(regReq.request.method).toBe('POST');
    expect(regReq.request.body.email).toBe('carla@example.com');
    regReq.flush({
      accessToken: 'tok',
      tokenType: 'Bearer',
      expiresIn: 86400,
      client: {
        id: 5,
        firstName: 'Carla',
        lastName: 'Ruiz',
        address: 'Av. Primavera 123',
        phoneNumber: '999888777',
        email: 'carla@example.com',
        isActive: true,
      },
    });

    const created = await registerPromise;
    expect(created.id).toBe(5);
    expect(service.items().length).toBe(1);

    const togglePromise = service.setActive(5, false);
    const toggleReq = httpMock.expectOne(apiUrl('/api/v1/clients/5/active?active=false'));
    expect(toggleReq.request.method).toBe('PATCH');
    toggleReq.flush(null);
    await togglePromise;
    expect(service.items()[0].isActive).toBeFalse();
  });

  it('updates own profile via PUT /api/v1/clients/me', async () => {
    const updatePromise = service.updateMe({
      firstName: 'Carla',
      lastName: 'Ruiz',
      address: 'Satipo',
      phoneNumber: '999888777',
    });

    const req = httpMock.expectOne(apiUrl('/api/v1/clients/me'));
    expect(req.request.method).toBe('PUT');
    req.flush({
      id: 5,
      firstName: 'Carla',
      lastName: 'Ruiz',
      address: 'Satipo',
      phoneNumber: '999888777',
      email: 'carla@example.com',
    });

    const updated = await updatePromise;
    expect(updated.address).toBe('Satipo');
  });
});
