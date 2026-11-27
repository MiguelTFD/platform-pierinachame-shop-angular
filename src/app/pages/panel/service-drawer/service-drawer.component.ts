import { DOCUMENT } from '@angular/common';
import {
  Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal, viewChild,
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { getApiErrorMessage } from '../../../core/api-error';
import { ServicesService } from '../../../core/services.service';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

const FOCUS_DELAY_MS = 120;

/** Side drawer for creating a beauty service via POST /api/v1/services. */
@Component({
  standalone: true,
  selector: 'app-service-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  templateUrl: './service-drawer.component.html'
})
export class ServiceDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() initialCategory = '';

  @Output() created = new EventEmitter<void>();
  @Output() close = new EventEmitter<void>();

  protected readonly services = inject(ServicesService);
  private readonly document = inject(DOCUMENT);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  private lastFocusedElement: HTMLElement | null = null;
  private focusTimer?: ReturnType<typeof setTimeout>;

  protected readonly errorMessage = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(80)]],
    category: ['', [Validators.required, notBlankValidator, Validators.maxLength(60)]],
    durationMinutes: [60, [Validators.required, Validators.min(5)]],
    price: [0, [Validators.required, Validators.min(0)]],
    description: [''],
    imageUrl: [''],
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.focusTimer));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open']) return;
    clearTimeout(this.focusTimer);
    this.errorMessage.set('');

    if (this.open) {
      this.form.reset({
        name: '',
        category: this.initialCategory,
        durationMinutes: 60,
        price: 0,
        description: '',
        imageUrl: '',
      });
      this.lastFocusedElement = this.document.activeElement as HTMLElement | null;
      this.focusTimer = setTimeout(() => this.nameInput().nativeElement.focus(), FOCUS_DELAY_MS);
    } else if (this.lastFocusedElement && this.document.contains(this.lastFocusedElement)) {
      this.lastFocusedElement.focus();
    }
  }

  protected async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    this.errorMessage.set('');
    try {
      await this.services.create({
        name: values.name.trim(),
        category: values.category.trim(),
        durationMinutes: Number(values.durationMinutes),
        price: Number(values.price),
        description: values.description.trim(),
        ...(values.imageUrl.trim() ? { imageUrl: values.imageUrl.trim() } : {}),
      });
      this.created.emit();
      this.close.emit();
    } catch (error) {
      this.errorMessage.set(getApiErrorMessage(error, 'No se pudo crear el servicio.'));
    }
  }
}
