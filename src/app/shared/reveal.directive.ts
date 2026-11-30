import { DestroyRef, Directive, ElementRef, afterNextRender, inject, signal } from '@angular/core';

@Directive({
  standalone: true,
  selector: '[data-reveal]',
  host: { '[class.visible]': 'visible()' }
})
export class RevealDirective {
  protected readonly visible = signal(false);

  constructor() {
    const element = inject(ElementRef<HTMLElement>).nativeElement;
    const destroyRef = inject(DestroyRef);
    let observer: IntersectionObserver | undefined;

    afterNextRender(() => {
      if (!('IntersectionObserver' in window)) {
        this.visible.set(true);
        return;
      }
      observer = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.visible.set(true);
          observer?.disconnect();
        }
      }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
      observer.observe(element);
    });

    destroyRef.onDestroy(() => observer?.disconnect());
  }
}
