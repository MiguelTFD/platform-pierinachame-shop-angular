import { DOCUMENT } from '@angular/common';
import {
  Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject, viewChild
} from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { CategoriasService } from '../../../core/categorias.service';
import { Servicio } from '../../../core/models';
import { noSoloEspacios } from '../../../core/validadores';
import { DrawerComponent } from '../../../shared/drawer/drawer.component';

const RETRASO_FOCO_MS = 120;

/**
 * Cajón lateral para crear o editar un servicio.
 */
@Component({
  standalone: true,
  selector: 'app-servicio-drawer',
  imports: [ReactiveFormsModule, DrawerComponent],
  templateUrl: './servicio-drawer.component.html'
})
export class ServicioDrawerComponent implements OnChanges {
  @Input() abierto = false;
  @Input() servicio: Servicio | null = null;
  @Input() codigo = '';
  /** Categoría que se pone sola al crear (cuando se abre desde Categorías) */
  @Input() categoriaInicial = '';

  @Output() guardar = new EventEmitter<Omit<Servicio, 'id'>>();
  @Output() cerrar = new EventEmitter<void>();

  protected readonly categorias = inject(CategoriasService);
  private readonly document = inject(DOCUMENT);
  private readonly inputNombre = viewChild.required<ElementRef<HTMLInputElement>>('inputNombre');
  private ultimoFoco: HTMLElement | null = null;
  private temporizadorFoco?: ReturnType<typeof setTimeout>;

  protected readonly form = inject(NonNullableFormBuilder).group({
    nombre: ['', [Validators.required, noSoloEspacios, Validators.maxLength(60)]],
    cat: ['', Validators.required],
    dur: [60, [Validators.required, Validators.min(5)]],
    precio: [0, [Validators.required, Validators.min(0)]],
    desc: [''],
    activo: [true]
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizadorFoco));
  }

  ngOnChanges(cambios: SimpleChanges): void {
    if (!cambios['abierto']) return;
    clearTimeout(this.temporizadorFoco);

    if (this.abierto) {
      const s = this.servicio;
      this.form.reset({
        nombre: s?.nombre ?? '', cat: s?.cat ?? this.categoriaInicial, dur: s?.dur ?? 60, precio: s?.precio ?? 0,
        desc: s?.desc ?? '', activo: s?.activo ?? true
      });
      this.ultimoFoco = this.document.activeElement as HTMLElement | null;
      this.temporizadorFoco = setTimeout(() => this.inputNombre().nativeElement.focus(), RETRASO_FOCO_MS);
    } else if (this.ultimoFoco && this.document.contains(this.ultimoFoco)) {
      this.ultimoFoco.focus();
    }
  }

  protected enviar(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.guardar.emit({
      nombre: v.nombre.trim(), cat: v.cat, dur: Number(v.dur), precio: Number(v.precio),
      desc: v.desc.trim(), activo: v.activo
    });
  }
}
