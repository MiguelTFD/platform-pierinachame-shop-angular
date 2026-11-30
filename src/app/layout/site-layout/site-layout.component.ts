import { Component, DestroyRef, ElementRef, afterNextRender, inject, viewChild } from '@angular/core';
import { RouterOutlet } from '@angular/router';

/** Public website shell providing scroll progress bar and cursor glow once. */
@Component({
  standalone: true,
  selector: 'app-site-layout',
  imports: [RouterOutlet],
  host: { class: 'site' },
  template: `
    <div id="progress-bar" #progressBar></div>
    <div id="cursor-glow" #cursorGlow></div>
    <router-outlet />
  `
})
export class SiteLayoutComponent {
  private readonly progressBar = viewChild.required<ElementRef<HTMLElement>>('progressBar');
  private readonly cursorGlow = viewChild.required<ElementRef<HTMLElement>>('cursorGlow');

  constructor() {
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const bar = this.progressBar().nativeElement;
      const glow = this.cursorGlow().nativeElement;

      const updateProgressBar = () => {
        const scrollable = document.documentElement.scrollHeight - innerHeight;
        bar.style.transform = `scaleX(${scrollable > 0 ? scrollY / scrollable : 0})`;
      };
      const moveCursorGlow = (event: PointerEvent) => {
        glow.style.left = event.clientX + 'px';
        glow.style.top = event.clientY + 'px';
      };

      addEventListener('scroll', updateProgressBar, { passive: true });
      updateProgressBar();

      const hasFinePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
      if (hasFinePointer) addEventListener('pointermove', moveCursorGlow);

      destroyRef.onDestroy(() => {
        removeEventListener('scroll', updateProgressBar);
        removeEventListener('pointermove', moveCursorGlow);
      });
    });
  }
}
