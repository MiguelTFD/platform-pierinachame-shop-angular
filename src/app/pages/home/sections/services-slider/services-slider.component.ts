import { Component, DestroyRef, ElementRef, Input, OnInit, inject, signal, viewChild, viewChildren } from '@angular/core';
import { CategoriaServicio } from '../../../../core/models';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';

const LIMITE_OCULTO = 3;
const PAUSA_PASO_MS = 170;
const UMBRAL_ARRASTRE_PX = 8;
const UMBRAL_CAMBIO_PX = 45;

/**
 * Carrusel 3D de categorías.
 * Cada tarjeta tiene una posición: 0 = al centro, -1/1 = a los lados, ±3 = escondida.
 */
@Component({
  standalone: true,
  selector: 'app-services-slider',
  imports: [RevealDirective, SectionHeaderComponent],
  templateUrl: './services-slider.component.html'
})
export class ServicesSliderComponent implements OnInit {
  @Input({ required: true }) categorias: CategoriaServicio[] = [];

  protected readonly pos = signal<number[]>([]);
  protected readonly activo = signal(0);
  protected readonly arrastrando = signal(false);

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly tarjetas = viewChildren<ElementRef<HTMLElement>>('tarjeta');

  private cadena?: ReturnType<typeof setTimeout>;
  private inicioX: number | null = null;
  private arrastro = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.cadena));
  }

  ngOnInit(): void {
    const n = this.categorias.length;
    this.pos.set(this.categorias.map((_, i) => (i > n / 2 ? i - n : i)));
  }

  protected oculta(i: number): boolean {
    return Math.abs(this.pos()[i]) >= LIMITE_OCULTO;
  }

  /** Mueve todo el carrusel un lugar (dir = 1 adelante, -1 atrás) */
  private paso(dir: number): void {
    const pos = [...this.pos()];
    const entra = dir > 0 ? LIMITE_OCULTO : -LIMITE_OCULTO;
    const aMover: number[] = [];

    pos.forEach((p, i) => {
      if (Math.abs(p) >= LIMITE_OCULTO && p !== entra) {
        pos[i] = entra;
        aMover.push(i);
      }
    });
    if (aMover.length) {
      const els = this.tarjetas();
      aMover.forEach((i) => {
        const el = els[i].nativeElement;
        el.classList.add('no-move');
        el.style.setProperty('--d', String(entra));
        el.style.setProperty('--ad', String(LIMITE_OCULTO));
      });
      void this.viewport().nativeElement.offsetWidth;
      aMover.forEach((i) => els[i].nativeElement.classList.remove('no-move'));
    }

    const n = pos.length;
    this.pos.set(pos.map((p) => p - dir));
    this.activo.update((a) => (a + dir + n) % n);
  }

  /** Va hasta la tarjeta "destino" por el camino más corto, paso a paso */
  protected irA(destino: number): void {
    clearTimeout(this.cadena);
    const n = this.categorias.length;
    const adelante = (destino - this.activo() + n) % n;
    const atras = n - adelante;
    const dir = adelante <= atras ? 1 : -1;
    let pasos = Math.min(adelante, atras);

    const siguiente = () => {
      if (pasos-- <= 0) return;
      this.paso(dir);
      this.cadena = setTimeout(siguiente, PAUSA_PASO_MS);
    };
    siguiente();
  }

  protected mover(dir: number): void {
    const n = this.categorias.length;
    this.irA((this.activo() + dir + n) % n);
  }

  protected teclado(e: KeyboardEvent): void {
    if (e.key === 'ArrowRight') { e.preventDefault(); this.mover(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); this.mover(-1); }
  }

  protected bajar(e: PointerEvent): void {
    this.inicioX = e.clientX;
    this.arrastro = false;
  }

  protected arrastrar(e: PointerEvent): void {
    if (this.inicioX === null) return;
    if (Math.abs(e.clientX - this.inicioX) > UMBRAL_ARRASTRE_PX) {
      this.arrastro = true;
      this.arrastrando.set(true);
    }
  }

  protected soltar(e: PointerEvent): void {
    if (this.inicioX === null) return;
    const dx = e.clientX - this.inicioX;
    this.inicioX = null;
    this.arrastrando.set(false);
    if (Math.abs(dx) > UMBRAL_CAMBIO_PX) this.mover(dx < 0 ? 1 : -1);
  }

  protected cancelar(): void {
    this.inicioX = null;
    this.arrastrando.set(false);
  }

  protected salir(e: PointerEvent): void {
    if (e.pointerType === 'mouse') this.soltar(e);
  }

  protected clicTarjeta(i: number): void {
    if (this.arrastro) { this.arrastro = false; return; }
    const p = this.pos()[i];
    if (p !== 0 && Math.abs(p) < LIMITE_OCULTO) this.irA(i);
  }
}
