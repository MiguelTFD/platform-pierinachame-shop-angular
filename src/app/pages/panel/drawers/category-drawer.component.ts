import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { resolveMediaUrl } from '../../../core/api.config';
import { IMAGE_ACCEPT_ATTR, readImagePreview, validateImageFile } from '../../../core/media';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

export interface CategoryFormSubmission {
  name: string;
  description: string;
  imageUrl: string | null;
  file: File | null;
}

/** Reusable drawer for creating or editing a service or product category with image upload. */
@Component({
  standalone: true,
  selector: 'app-category-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  template: `
    <app-drawer
      [open]="open"
      [title]="title"
      formId="category-editor-form"
      [saveLabel]="saveLabel"
      (close)="close.emit()">
      <form id="category-editor-form" ngNativeValidate [formGroup]="form" (ngSubmit)="submit()">

        <div class="foto-editor">
          <div class="service-preview" aria-hidden="true">
            @if (previewUrl()) {
              <img [src]="previewUrl()" [alt]="form.controls.name.value || 'Vista previa de categoría'">
            } @else {
              <i class="fa-solid fa-image"></i>
            }
          </div>
          <div>
            <label class="btn-sm btn-ghost foto-btn">
              <i class="fa-solid fa-camera"></i> {{ previewUrl() ? 'Cambiar foto' : 'Subir foto' }}
              <input type="file" [accept]="imageAccept" (change)="selectPhoto($event)" hidden>
            </label>
            @if (previewUrl()) {
              <button type="button" class="link-btn" (click)="clearPhoto()">Quitar foto</button>
            }
            <p class="mini">JPEG, PNG o WEBP (máx. 5 MB).</p>
            @if (photoError()) { <p class="form-aviso">{{ photoError() }}</p> }
          </div>
        </div>

        <div class="f">
          <label for="cat-name">Nombre</label>
          <input id="cat-name" formControlName="name" required maxlength="100" [placeholder]="namePlaceholder">
        </div>

        @if (showDescription) {
          <div class="f">
            <label for="cat-desc">Descripción (opcional)</label>
            <textarea id="cat-desc" formControlName="description" maxlength="500" placeholder="Breve descripción de la categoría"></textarea>
          </div>
        }

        <div class="f">
          <label for="cat-image">URL de imagen externa (opcional)</label>
          <input id="cat-image" type="url" formControlName="imageUrl" maxlength="255" placeholder="https://..." (input)="onExternalUrlInput()">
          @if (hasSelectedFile()) {
            <span class="mini">Se usará la imagen subida desde tu dispositivo.</span>
          }
        </div>

        @if (errorMessage) { <p class="form-aviso">{{ errorMessage }}</p> }
      </form>
    </app-drawer>
  `
})
export class CategoryDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() title = 'Nueva categoría';
  @Input() saveLabel = 'Guardar categoría';
  @Input() namePlaceholder = 'Ej. Uñas';
  @Input() showDescription = false;
  @Input() initialName = '';
  @Input() initialDescription = '';
  @Input() initialImageUrl: string | null | undefined = null;
  @Input() errorMessage = '';

  @Output() save = new EventEmitter<CategoryFormSubmission>();
  @Output() close = new EventEmitter<void>();

  protected readonly imageAccept = IMAGE_ACCEPT_ATTR;
  protected readonly previewUrl = signal('');
  protected readonly hasSelectedFile = signal(false);
  protected readonly photoError = signal('');

  private selectedFile: File | null = null;
  private preservedImageUrl: string | null = null;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(100)]],
    description: ['', Validators.maxLength(500)],
    imageUrl: ['', Validators.maxLength(255)],
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;

    const existingUrl = this.initialImageUrl ?? null;
    const isExternalUrl = !!existingUrl && /^https?:\/\//i.test(existingUrl);
    this.selectedFile = null;
    this.hasSelectedFile.set(false);
    this.photoError.set('');
    this.preservedImageUrl = existingUrl;
    this.previewUrl.set(resolveMediaUrl(existingUrl));

    this.form.reset({
      name: this.initialName,
      description: this.initialDescription,
      imageUrl: isExternalUrl ? existingUrl : '',
    });
  }

  protected async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      this.photoError.set(validationError);
      return;
    }

    this.selectedFile = file;
    this.hasSelectedFile.set(true);
    this.photoError.set('');
    this.previewUrl.set(await readImagePreview(file));
  }

  protected clearPhoto(): void {
    this.selectedFile = null;
    this.hasSelectedFile.set(false);
    this.preservedImageUrl = null;
    this.photoError.set('');
    this.form.controls.imageUrl.setValue('');
    this.previewUrl.set('');
  }

  protected onExternalUrlInput(): void {
    if (this.selectedFile) return;
    const url = this.form.controls.imageUrl.value.trim();
    this.previewUrl.set(url || resolveMediaUrl(this.preservedImageUrl));
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    const externalUrl = values.imageUrl.trim();
    this.save.emit({
      name: values.name.trim(),
      description: values.description.trim(),
      imageUrl: externalUrl || this.preservedImageUrl,
      file: this.selectedFile,
    });
  }
}
