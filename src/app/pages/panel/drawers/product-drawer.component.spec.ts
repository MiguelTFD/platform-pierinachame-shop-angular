import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiUrl } from '../../../core/api.config';
import { ProductDrawerComponent } from './product-drawer.component';

@Component({
  standalone: true,
  imports: [ProductDrawerComponent],
  template: `<app-product-drawer [open]="open" (close)="closed = true" />`,
})
class HostProductDrawerComponent {
  open = false;
  closed = false;
}

describe('ProductDrawerComponent', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostProductDrawerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('creates a brand and category inline and submits a product with SkuPayload', async () => {
    const fixture = TestBed.createComponent(HostProductDrawerComponent);
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    httpMock.expectOne((r) => r.url === apiUrl('/api/v1/catalog/brands')).flush([]);
    httpMock.expectOne((r) => r.url === apiUrl('/api/v1/catalog/categories')).flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    // Open inline brand creator and submit
    const buttons = Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
    buttons.find((b) => b.textContent?.includes('+ Nueva marca'))!.click();
    fixture.detectChanges();

    const brandInput = fixture.nativeElement.querySelector('#new-brand-name') as HTMLInputElement;
    brandInput.value = 'OPI';
    brandInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveBrandBtn = Array.from(fixture.nativeElement.querySelectorAll('button'))
      .find((b) => (b as HTMLButtonElement).textContent?.includes('Guardar marca')) as HTMLButtonElement;
    saveBrandBtn.click();

    const brandReq = httpMock.expectOne(apiUrl('/api/v1/catalog/brands'));
    expect(brandReq.request.method).toBe('POST');
    brandReq.flush({ id: 7, name: 'OPI', isActive: true });
    await fixture.whenStable();
    fixture.detectChanges();

    // Open inline product category creator and submit
    const newCatBtn = Array.from(fixture.nativeElement.querySelectorAll('button'))
      .find((b) => (b as HTMLButtonElement).textContent?.includes('+ Nueva categoría')) as HTMLButtonElement;
    newCatBtn.click();
    fixture.detectChanges();

    const catInput = fixture.nativeElement.querySelector('#new-cat-name') as HTMLInputElement;
    catInput.value = 'Manicure';
    catInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const saveCatBtn = Array.from(fixture.nativeElement.querySelectorAll('button'))
      .find((b) => (b as HTMLButtonElement).textContent?.includes('Guardar categoría')) as HTMLButtonElement;
    saveCatBtn.click();

    const catReq = httpMock.expectOne(apiUrl('/api/v1/catalog/categories'));
    expect(catReq.request.method).toBe('POST');
    catReq.flush({ id: 9, name: 'Manicure', isActive: true });
    await fixture.whenStable();
    fixture.detectChanges();

    // Fill product + SKU fields and submit
    const nameInput = fixture.nativeElement.querySelector('#d-name') as HTMLInputElement;
    nameInput.value = 'Esmalte Gel';
    nameInput.dispatchEvent(new Event('input'));

    const skuCode = fixture.nativeElement.querySelector('#sku-code-0') as HTMLInputElement;
    skuCode.value = 'OPI-GEL-15';
    skuCode.dispatchEvent(new Event('input'));

    const skuPres = fixture.nativeElement.querySelector('#sku-pres-0') as HTMLInputElement;
    skuPres.value = 'Frasco 15 ml';
    skuPres.dispatchEvent(new Event('input'));

    const skuPrice = fixture.nativeElement.querySelector('#sku-price-0') as HTMLInputElement;
    skuPrice.value = '45';
    skuPrice.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#product-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const prodReq = httpMock.expectOne(apiUrl('/api/v1/catalog/products'));
    expect(prodReq.request.method).toBe('POST');
    expect(prodReq.request.body).toEqual({
      brandId: 7,
      name: 'Esmalte Gel',
      baseDescription: '',
      categoryIds: [9],
      skus: [{ skuCode: 'OPI-GEL-15', presentationName: 'Frasco 15 ml', currentPrice: 45 }],
    });
    prodReq.flush({ id: 100, name: 'Esmalte Gel', brandName: 'OPI', startingPrice: 45 });

    await fixture.whenStable();
    expect(fixture.componentInstance.closed).toBeTrue();
  });
});
