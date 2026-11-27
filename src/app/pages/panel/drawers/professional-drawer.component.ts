import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriesService } from '../../../core/categories.service';
import { resizeImageFile } from '../../../core/image';
import { Professional } from '../../../core/models';
import { ProfessionalsService } from '../../../core/professionals.service';
import { UsersService } from '../../../core/users.service';
import { PERU_MOBILE_PATTERN, notBlankValidator } from '../../../core/validators';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

/** Create or edit a professional profile: photo, name, specialty, and assigned categories. */
@Component({
  standalone: true,
  selector: 'app-professional-drawer',
  imports: [ReactiveFormsModule, DrawerComponent, AvatarComponent],
  template: `
    <app-drawer [open]="open" [title]="professional ? 'Editar profesional' : 'Nueva profesional'"
                formId="professional-form" (close)="close.emit()">
      <form id="professional-form" ngNativeValidate [formGroup]="form" (ngSubmit)="save()">

        <div class="foto-editor">
          <app-avatar [name]="form.controls.name.value || '?'" [photo]="photo()" [size]="104" />
          <div>
            <label class="btn-sm btn-ghost foto-btn">
              <i class="fa-solid fa-camera"></i> {{ photo() ? 'Cambiar foto' : 'Subir foto' }}
              <input type="file" accept="image/*" (change)="selectPhoto($event)" hidden>
            </label>
            @if (photo()) {
              <button type="button" class="link-btn" (click)="photo.set('')">Quitar foto</button>
            }
            <p class="mini">JPG o PNG. Se ajusta sola a un tamaño pequeño.</p>
            @if (photoError()) { <p class="form-aviso">{{ photoError() }}</p> }
          </div>
        </div>

        <div class="f">
          <label for="p-name">Nombre</label>
          <input id="p-name" formControlName="name" required maxlength="50" placeholder="Ej. Rosa Medina">
        </div>
        <div class="row2">
          <div class="f">
            <label for="p-specialty">Especialidad</label>
            <input id="p-specialty" formControlName="specialty" required maxlength="40" placeholder="Ej. Manicurista">
          </div>
          <div class="f">
            <label for="p-phone">Celular</label>
            <input id="p-phone" formControlName="phone" pattern="9[0-9]{8}" maxlength="9" inputmode="numeric" placeholder="9XXXXXXXX">
          </div>
        </div>

        <fieldset class="cat-opciones">
          <legend>¿Qué tareas hace? <span>Marca todas las que correspondan</span></legend>
          <div class="cat-grid">
            @for (category of categories.items(); track category) {
              @let selected = selectedCategories().includes(category);
              <label class="cat-op" [class.on]="selected">
                <input type="checkbox" [checked]="selected" (change)="toggleCategory(category)">
                <span class="cat-caja" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                <span class="cat-txt">{{ category }}</span>
                <span class="cat-si" aria-hidden="true">{{ selected ? 'Sí' : 'No' }}</span>
              </label>
            }
          </div>
          <p class="mini">{{ selectedCategories().length }} de {{ categories.items().length }} tareas marcadas</p>
          @if (attempted() && !selectedCategories().length) { <p class="form-aviso">Marca al menos una tarea.</p> }
        </fieldset>

        <label class="check"><input type="checkbox" formControlName="active"><span>Activa (aparece en la web para reservar)</span></label>
      </form>
    </app-drawer>
  `
})
export class ProfessionalDrawerComponent implements OnChanges {
  @Input() open = false;
  @Input() professional: Professional | null = null;
  @Output() close = new EventEmitter<void>();

  protected readonly categories = inject(CategoriesService);
  private readonly professionals = inject(ProfessionalsService);
  private readonly users = inject(UsersService);

  protected readonly photo = signal('');
  protected readonly selectedCategories = signal<string[]>([]);
  protected readonly attempted = signal(false);
  protected readonly photoError = signal('');

  protected readonly form = inject(NonNullableFormBuilder).group({
    name: ['', [Validators.required, notBlankValidator]],
    specialty: ['', [Validators.required, notBlankValidator]],
    phone: ['', Validators.pattern(PERU_MOBILE_PATTERN)],
    active: [true]
  });

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['open'] || !this.open) return;
    const current = this.professional;
    this.form.reset({
      name: current?.name ?? '',
      specialty: current?.specialty ?? '',
      phone: current?.phone ?? '',
      active: current?.active ?? true,
    });
    this.photo.set(current?.photo ?? '');
    this.selectedCategories.set([...(current?.categories ?? [])]);
    this.attempted.set(false);
    this.photoError.set('');
  }

  protected toggleCategory(category: string): void {
    this.selectedCategories.update((list) =>
      list.includes(category) ? list.filter((item) => item !== category) : [...list, category]);
  }

  protected async selectPhoto(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      this.photoError.set('Ese archivo no es una imagen.');
      return;
    }
    try {
      this.photo.set(await resizeImageFile(file));
      this.photoError.set('');
    } catch {
      this.photoError.set('No se pudo leer la imagen. Prueba con otra.');
    }
  }

  protected save(): void {
    this.attempted.set(true);
    if (this.form.invalid || !this.selectedCategories().length) return;
    const values = this.form.getRawValue();
    const payload = {
      name: values.name.trim(),
      specialty: values.specialty.trim(),
      phone: values.phone.trim(),
      active: values.active,
      photo: this.photo(),
      categories: this.selectedCategories(),
    };
    if (this.professional) {
      this.professionals.update(this.professional.id, payload);
      this.users.renameProfessional(this.professional.id, payload.name);
    } else {
      this.professionals.add({ id: this.professionals.nextId(), ...payload });
    }
    this.close.emit();
  }
}
