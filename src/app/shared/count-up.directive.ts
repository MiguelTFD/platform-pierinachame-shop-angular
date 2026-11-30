import { DestroyRef, Directive, ElementRef, Input, afterNextRender, inject } from '@angular/core';

const ANIMATION_DURATION_MS = 1800;

/** Animated numeric counter triggered when scrolled into view. */
@Directive({
  standalone: true,
  selector: '[appCountUp]'
})
export class CountUpDirective {
  @Input({ required: true }) appCountUp = 0;
  @Input() decimals = 0;

  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;
  private observer?: IntersectionObserver;
  private frameId?: number;

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      if (!('IntersectionObserver' in window)) {
        this.element.textContent = this.appCountUp.toFixed(this.decimals);
        return;
      }
      this.element.textContent = (0).toFixed(this.decimals);
      this.observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        this.observer?.disconnect();
        this.animate();
      }, { threshold: 0.6 });
      this.observer.observe(this.element);
    });

    destroyRef.onDestroy(() => {
      this.observer?.disconnect();
      if (this.frameId !== undefined) cancelAnimationFrame(this.frameId);
    });
  }

  private animate(): void {
    const target = this.appCountUp;
    const startTime = performance.now();
    const step = (now: number) => {
      const progress = Math.min((now - startTime) / ANIMATION_DURATION_MS, 1);
      const current = target * (1 - Math.pow(1 - progress, 3));
      this.element.textContent = current.toFixed(this.decimals);
      if (progress < 1) {
        this.frameId = requestAnimationFrame(step);
      }
    };
    this.frameId = requestAnimationFrame(step);
  }
}
