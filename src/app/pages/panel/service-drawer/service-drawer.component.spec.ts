import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from '../../../core/api.config';
import { ServiceItem } from '../../../core/models';
import { ServicesService } from '../../../core/services.service';
import { ServiceDrawerComponent } from './service-drawer.component';

@Component({
  standalone: true,
  imports: [ServiceDrawerComponent],
  template: `
    <app-service-drawer
      [open]="open"
      [service]="service"
      [initialCategoryId]="initialCategoryId"
      (saved)="savedCount = savedCount + 1"
      (close)="closed = true" />
  `,
})
class HostServiceDrawerComponent {
  open = false;
  service: ServiceItem | null = null;
  initialCategoryId: number | null = null;
  savedCount = 0;
  closed = false;
}

function attachFile(input: HTMLInputElement, file: File): void {
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change'));
}

function flushAsync(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe('ServiceDrawerComponent', () => {
  let httpMock: HttpTestingController;
  let servicesService: ServicesService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostServiceDrawerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
    servicesService = TestBed.inject(ServicesService);
    servicesService.serviceCategories.set([
      { id: 1, name: 'Uñas', description: 'Manicure y pedicure', isActive: true },
      { id: 2, name: 'Pestañas', description: 'Lifting y extensiones', isActive: true },
    ]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('creates a service with selected categoryId and uploaded image via POST /api/v1/services/with-image', async () => {
    const fixture = TestBed.createComponent(HostServiceDrawerComponent);
    fixture.componentInstance.open = true;
    fixture.componentInstance.initialCategoryId = 1;
    fixture.detectChanges();

    const nameInput = fixture.nativeElement.querySelector('#s-name') as HTMLInputElement;
    nameInput.value = 'Manicure Gel';
    nameInput.dispatchEvent(new Event('input'));

    const priceInput = fixture.nativeElement.querySelector('#s-price') as HTMLInputElement;
    priceInput.value = '80';
    priceInput.dispatchEvent(new Event('input'));

    const fileInput = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['image-bytes'], 'manicure.webp', { type: 'image/webp' });
    attachFile(fileInput, file);
    await flushAsync();
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#service-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const req = httpMock.expectOne(apiUrl('/api/v1/services/with-image'));
    expect(req.request.method).toBe('POST');
    const body = req.request.body as FormData;
    expect(body instanceof FormData).toBeTrue();
    expect(JSON.parse(await (body.get('data') as Blob).text())).toEqual({
      name: 'Manicure Gel',
      categoryId: 1,
      durationMinutes: 60,
      price: 80,
      description: '',
    });
    expect((body.get('file') as File).name).toBe('manicure.webp');

    req.flush({
      id: 1,
      name: 'Manicure Gel',
      categoryId: 1,
      categoryName: 'Uñas',
      durationMinutes: 60,
      price: 80,
      description: '',
      imageUrl: '/uploads/services/manicure.webp',
      isActive: true,
    });
    await flushAsync();

    expect(fixture.componentInstance.savedCount).toBe(1);
    expect(fixture.componentInstance.closed).toBeTrue();
  });

  it('rejects unsupported file types and keeps form free of invalid file', async () => {
    const fixture = TestBed.createComponent(HostServiceDrawerComponent);
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    const fileInput = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    attachFile(fileInput, new File(['gif'], 'bad.gif', { type: 'image/gif' }));
    await flushAsync();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Solo se permiten imágenes JPEG, PNG o WEBP.');
  });

  it('edits an existing service via PUT with categoryId and replaces its photo via POST /{id}/image', async () => {
    const fixture = TestBed.createComponent(HostServiceDrawerComponent);
    fixture.componentInstance.service = {
      id: 5,
      name: 'Lifting',
      description: 'Clásico',
      categoryId: 2,
      categoryName: 'Pestañas',
      durationMinutes: 45,
      price: 90,
      imageUrl: '/uploads/services/old.jpg',
      isActive: true,
    };
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    const nameInput = fixture.nativeElement.querySelector('#s-name') as HTMLInputElement;
    nameInput.value = 'Lifting Keratina';
    nameInput.dispatchEvent(new Event('input'));

    const fileInput = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    const newFile = new File(['new-png'], 'lifting.png', { type: 'image/png' });
    attachFile(fileInput, newFile);
    await flushAsync();
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#service-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const putReq = httpMock.expectOne(apiUrl('/api/v1/services/5'));
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({
      name: 'Lifting Keratina',
      description: 'Clásico',
      categoryId: 2,
      durationMinutes: 45,
      price: 90,
      imageUrl: '/uploads/services/old.jpg',
      isActive: true,
    });
    putReq.flush({ id: 5, ...putReq.request.body, categoryName: 'Pestañas' });
    await flushAsync();

    const imgReq = httpMock.expectOne(apiUrl('/api/v1/services/5/image'));
    expect(imgReq.request.method).toBe('POST');
    expect(((imgReq.request.body as FormData).get('file') as File).name).toBe('lifting.png');
    imgReq.flush({ id: 5, ...putReq.request.body, categoryName: 'Pestañas', imageUrl: '/uploads/services/lifting.png' });

    await flushAsync();
    expect(fixture.componentInstance.savedCount).toBe(1);
    expect(fixture.componentInstance.closed).toBeTrue();
  });
});
