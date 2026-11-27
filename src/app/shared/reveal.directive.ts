import { DestroyRef, Directive, ElementRef, afterNextRender, inject, signal } from '@angular/core';

@Directive({
  standalone: true,
  selector: '[data-reveal]',
  host: { '[class.visible]': 'visible()' }
})
export class RevealDirective {
  protected readonly visible = signal(false);

  constructor() {
    const el = inject(ElementRef<HTMLElement>).nativeElement;
    const destroyRef = inject(DestroyRef);
    let observador: IntersectionObserver | undefined;

    afterNextRender(() => {
      if (!('IntersectionObserver' in window)) {
        this.visible.set(true);
        return;
      }
      observador = new IntersectionObserver((entradas) => {
        if (entradas.some((e) => e.isIntersecting)) {
          this.visible.set(true);
          observador?.disconnect();
        }
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
      observador.observe(el);
    });

    destroyRef.onDestroy(() => observador?.disconnect());
  }
}
