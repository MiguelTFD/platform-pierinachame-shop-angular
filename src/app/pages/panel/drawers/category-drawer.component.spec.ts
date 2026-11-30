import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CategoryDrawerComponent, CategoryFormSubmission } from './category-drawer.component';

@Component({
  standalone: true,
  imports: [CategoryDrawerComponent],
  template: `
    <app-category-drawer
      [open]="open"
      [showDescription]="true"
      [initialName]="initialName"
      [initialDescription]="initialDescription"
      [initialImageUrl]="initialImageUrl"
      (save)="lastSubmission = $event"
      (close)="closed = true" />
  `,
})
class HostCategoryDrawerComponent {
  open = false;
  initialName = '';
  initialDescription = '';
  initialImageUrl: string | null = null;
  lastSubmission: CategoryFormSubmission | null = null;
  closed = false;
}

function attachFile(input: HTMLInputElement, file: File): void {
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new Event('change'));
}

describe('CategoryDrawerComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HostCategoryDrawerComponent],
    });
  });

  it('emits name, description, and selected image file on submit', async () => {
    const fixture = TestBed.createComponent(HostCategoryDrawerComponent);
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    const nameInput = fixture.nativeElement.querySelector('#cat-name') as HTMLInputElement;
    nameInput.value = 'Uñas';
    nameInput.dispatchEvent(new Event('input'));

    const descInput = fixture.nativeElement.querySelector('#cat-desc') as HTMLTextAreaElement;
    descInput.value = 'Manicure y pedicure';
    descInput.dispatchEvent(new Event('input'));

    const fileInput = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;
    const file = new File(['img'], 'unas.webp', { type: 'image/webp' });
    attachFile(fileInput, file);
    await new Promise((r) => setTimeout(r, 0));
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#category-editor-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    expect(fixture.componentInstance.lastSubmission).toEqual({
      name: 'Uñas',
      description: 'Manicure y pedicure',
      imageUrl: null,
      file,
    });
  });

  it('preserves server-hosted /uploads/ imageUrl during edit when photo is unchanged', () => {
    const fixture = TestBed.createComponent(HostCategoryDrawerComponent);
    fixture.componentInstance.initialName = 'Cejas';
    fixture.componentInstance.initialImageUrl = '/uploads/service-categories/cejas.jpg';
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#category-editor-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    expect(fixture.componentInstance.lastSubmission).toEqual({
      name: 'Cejas',
      description: '',
      imageUrl: '/uploads/service-categories/cejas.jpg',
      file: null,
    });
  });
});
