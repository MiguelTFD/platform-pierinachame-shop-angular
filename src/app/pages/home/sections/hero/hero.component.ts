import { Component, DestroyRef, ElementRef, NgZone, afterNextRender, inject, signal, viewChild } from '@angular/core';
import { HERO_PHOTOS } from '../../../../data/site.data';

const SLIDE_INTERVAL_MS = 3500;

/** Hero cover with auto-rotating photo carousel. */
@Component({
  standalone: true,
  selector: 'app-hero',
  templateUrl: './hero.component.html'
})
export class HeroComponent {
  protected readonly photos = HERO_PHOTOS;
  protected readonly currentIndex = signal(0);
  protected readonly avatars = ['AM', 'CR', 'VL', 'KS'];

  private readonly arch = viewChild.required<ElementRef<HTMLElement>>('arch');

  constructor() {
    const zone = inject(NgZone);
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      zone.runOutsideAngular(() => {
        const timer = setInterval(
          () => this.currentIndex.update((index) => (index + 1) % this.photos.length),
          SLIDE_INTERVAL_MS,
        );

        const tiltArch = (event: PointerEvent) => {
          if (scrollY > innerHeight) return;
          const rotateY = (event.clientX / innerWidth - 0.5) * 10;
          const rotateX = (event.clientY / innerHeight - 0.5) * -8;
          this.arch().nativeElement.style.transform = `rotateY(${rotateY}deg) rotateX(${rotateX}deg)`;
        };
        const hasFinePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
        if (hasFinePointer) addEventListener('pointermove', tiltArch);

        destroyRef.onDestroy(() => {
          clearInterval(timer);
          removeEventListener('pointermove', tiltArch);
        });
      });
    });
  }
}
