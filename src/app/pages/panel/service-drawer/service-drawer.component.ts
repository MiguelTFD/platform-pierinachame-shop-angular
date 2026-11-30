import { DOCUMENT } from '@angular/common';
import {
  Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, computed, inject, signal, viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { IMAGE_ACCEPT_ATTR, readImagePreview, validateImageFile } from '../../../core/media';
import { ServiceItem, isEntityActive, serviceCategoryLabel } from '../../../core/models';
import { ServicesService } from '../../../core/services.service';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

const FOCUS_DELAY_MS = 120;

/** Side drawer for creating or editing a beauty service with category dropdown and multipart image upload. */
@Component({
  standalone: true,
  selector: 'app-service-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  templateUrl: './service-drawer.component.html'
})
export class ServiceDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() service: ServiceItem | null = null;
  @Input() initialCategoryId: number | null = null;

  @Output() saved = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  protected readonly services = inject(ServicesService);
  protected readonly imageAccept = IMAGE_ACCEPT_ATTR;
  private readonly document = inject(DOCUMENT);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  private lastFocusedElement: HTMLElement | null = null;
  private focusTimer?: ReturnType<typeof setTimeout>;
  private selectedFile: File | null = null;
  private preservedImageUrl: string | null = null;

  protected readonly previewUrl = signal('');
  protected readonly hasSelectedFile = signal(false);
  protected readonly photoError = signal('');
  protected readonly errorMessage = signal('');

  protected readonly categoryOptions = computed(() => {
    const active = this.services.activeServiceCategories();
    const current = this.service;
    if (current?.categoryId && !active.some((cat) => cat.id === current.categoryId)) {
      return [
        ...active,
        { id: current.categoryId, name: serviceCategoryLabel(current), isActive: false },
      ];
    }
    return active;
  });

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(150)]],
    categoryId: ['', Validators.required],
    durationMinutes: [60, [Validators.required, Validators.min(5)]],
    price: [0, [Validators.required, Validators.min(0)]],
    description: ['', Validators.maxLength(2000)],
    imageUrl: [''],
    isActive: [true],
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.focusTimer));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open']) return;
    clearTimeout(this.focusTimer);
    this.errorMessage.set('');
    this.photoError.set('');
    this.selectedFile = null;
    this.hasSelectedFile.set(false);

    if (this.open) {
      if (!this.services.serviceCategories().length) {
        void this.loadCategoriesAndDefault();
      }

      const current = this.service;
      const existingUrl = current?.imageUrl ?? null;
      const isExternalUrl = !!existingUrl && /^https?:\/\//i.test(existingUrl);
      this.preservedImageUrl = existingUrl;
      this.previewUrl.set(this.services.imageUrlOf(current));

      const defaultCategoryId =
        current?.categoryId
        ?? this.initialCategoryId
        ?? this.services.activeServiceCategories()[0]?.id
        ?? null;

      this.form.reset({
        name: current?.name ?? '',
        categoryId: defaultCategoryId ? String(defaultCategoryId) : '',
        durationMinutes: current?.durationMinutes ?? 60,
        price: current?.price ?? 0,
        description: current?.description ?? '',
        imageUrl: isExternalUrl ? existingUrl : '',
        isActive: current ? isEntityActive(current) : true,
      });
      this.lastFocusedElement = this.document.activeElement as HTMLElement | null;
      this.focusTimer = setTimeout(() => this.nameInput().nativeElement.focus(), FOCUS_DELAY_MS);
    } else if (this.lastFocusedElement && this.document.contains(this.lastFocusedElement)) {
      this.lastFocusedElement.focus();
    }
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
    this.previewUrl.set(url || (this.preservedImageUrl ? this.services.imageUrlOf({ imageUrl: this.preservedImageUrl }) : ''));
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    const categoryId = Number(values.categoryId);
    if (!categoryId) {
      this.errorMessage.set('Selecciona una categoría de servicio.');
      return;
    }

    const externalUrl = values.imageUrl.trim();
    this.errorMessage.set('');

    try {
      if (this.service) {
        const resolvedUrl = externalUrl || this.preservedImageUrl;
        await this.services.update(this.service.id, {
          name: values.name.trim(),
          categoryId,
          durationMinutes: Number(values.durationMinutes),
          price: Number(values.price),
          description: values.description.trim(),
          imageUrl: resolvedUrl,
          isActive: values.isActive,
        });
        if (this.selectedFile) {
          await this.services.uploadImage(this.service.id, this.selectedFile);
        }
      } else {
        await this.services.create({
          name: values.name.trim(),
          categoryId,
          durationMinutes: Number(values.durationMinutes),
          price: Number(values.price),
          description: values.description.trim(),
          ...(!this.selectedFile && externalUrl ? { imageUrl: externalUrl } : {}),
        }, this.selectedFile);
      }
      this.saved.emit();
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(
        getApiErrorMessage(error, this.service ? 'No se pudo actualizar el servicio.' : 'No se pudo crear el servicio.'),
      );
    }
  }

  private async loadCategoriesAndDefault(): Promise<void> {
    try {
      await this.services.loadCategories();
      if (!this.form.controls.categoryId.value) {
        const first = this.services.activeServiceCategories()[0];
        if (first) this.form.controls.categoryId.setValue(String(first.id));
      }
    } catch {
      // Categories list stays empty; user sees guidance below the select.
    }
  }
}
