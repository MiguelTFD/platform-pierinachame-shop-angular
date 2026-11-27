import { DOCUMENT } from '@angular/common';
import {
  Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, viewChild
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesService } from '../../../core/categories.service';
import { ServiceItem } from '../../../core/models';
import { notBlankValidator } from '../../../core/validators';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

const FOCUS_DELAY_MS = 120;

/** Side drawer for creating or editing a service. */
@Component({
  standalone: true,
  selector: 'app-service-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  templateUrl: './service-drawer.component.html'
})
export class ServiceDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() service: ServiceItem | null = null;
  @Input() code = '';
  @Input() initialCategory = '';

  @Output() save = new EventEmitter<Omit<ServiceItem, 'id'>>();
  @Output() close = new EventEmitter<void>();

  protected readonly categories = inject(CategoriesService);
  private readonly document = inject(DOCUMENT);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  private lastFocusedElement: HTMLElement | null = null;
  private focusTimer?: ReturnType<typeof setTimeout>;

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator, Validators.maxLength(60)]],
    category: ['', Validators.required],
    duration: [60, [Validators.required, Validators.min(5)]],
    price: [0, [Validators.required, Validators.min(0)]],
    description: [''],
    active: [true]
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.focusTimer));
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open']) return;
    clearTimeout(this.focusTimer);

    if (this.open) {
      const current = this.service;
      this.form.reset({
        name: current?.name ?? '',
        category: current?.category ?? this.initialCategory,
        duration: current?.duration ?? 60,
        price: current?.price ?? 0,
        description: current?.description ?? '',
        active: current?.active ?? true,
      });
      this.lastFocusedElement = this.document.activeElement as HTMLElement | null;
      this.focusTimer = setTimeout(() => this.nameInput().nativeElement.focus(), FOCUS_DELAY_MS);
    } else if (this.lastFocusedElement && this.document.contains(this.lastFocusedElement)) {
      this.lastFocusedElement.focus();
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    this.save.emit({
      name: values.name.trim(),
      category: values.category,
      duration: Number(values.duration),
      price: Number(values.price),
      description: values.description.trim(),
      active: values.active,
    });
  }
}
