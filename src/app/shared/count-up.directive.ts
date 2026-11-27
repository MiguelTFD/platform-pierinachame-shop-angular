import { DestroyRef, Directive, ElementRef, Input, afterNextRender, inject } from '@angular/core';

const DURACION_ANIMACION_MS = 1800;

/**
 * Contador animado:
 *   <b [appCountUp]="150"></b>
 *   <b [appCountUp]="5" [decimales]="1"></b>
 */
@Directive({
  standalone: true,
  selector: '[appCountUp]'
})
export class CountUpDirective {
  @Input({ required: true }) appCountUp = 0;
  @Input() decimales = 0;

  private readonly el = inject(ElementRef<HTMLElement>).nativeElement;
  private observador?: IntersectionObserver;
  private frameId?: number;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (!('IntersectionObserver' in window)) {
        this.el.textContent = this.appCountUp.toFixed(this.decimales);
        return;
      }
      this.el.textContent = (0).toFixed(this.decimales);
      this.observador = new IntersectionObserver((entradas) => {
        if (!entradas.some((e) => e.isIntersecting)) return;
        this.observador?.disconnect();
        this.animar();
      }, { threshold: 0.6 });
      this.observador.observe(this.el);
    });

    destroyRef.onDestroy(() => {
      this.observador?.disconnect();
      if (this.frameId !== undefined) cancelAnimationFrame(this.frameId);
    });
  }

  private animar(): void {
    const final = this.appCountUp;
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const progreso = Math.min((ahora - inicio) / DURACION_ANIMACION_MS, 1);
      const valor = final * (1 - Math.pow(1 - progreso, 3));
      this.el.textContent = valor.toFixed(this.decimales);
      if (progreso < 1) {
        this.frameId = requestAnimationFrame(paso);
      }
    };
    this.frameId = requestAnimationFrame(paso);
  }
}
