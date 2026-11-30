import { DOCUMENT } from '@angular/common';
import { Component, DestroyRef, HostListener, Input, afterNextRender, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ScrollSpyService } from '../../core/scroll-spy.service';

const SCROLL_THRESHOLD_PX = 40;
const MOBILE_BREAKPOINT_PX = 900;

/** Reusable public site header. */
@Component({
  standalone: true,
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-header.component.html'
})
export class SiteHeaderComponent {
  @Input() showLogin = false;
  @Input() ctaLabel = 'Reservar cita';
  @Input() ctaFragment = 'reservar';
  @Input() ctaPrimary = true;

  protected readonly spy = inject(ScrollSpyService);
  private readonly document = inject(DOCUMENT);

  protected readonly menuOpen = signal(false);
  protected readonly isScrolled = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => this.isScrolled.set(scrollY > SCROLL_THRESHOLD_PX));
    destroyRef.onDestroy(() => this.document.body.classList.remove('menu-open'));
  }

  @HostListener('window:scroll')
  onScroll(): void {
    this.isScrolled.set(scrollY > SCROLL_THRESHOLD_PX);
  }

  @HostListener('window:keydown.escape')
  onEscape(): void {
    this.setMenuOpen(false);
  }

  @HostListener('window:resize')
  onResize(): void {
    if (innerWidth > MOBILE_BREAKPOINT_PX) this.setMenuOpen(false);
  }

  protected setMenuOpen(open: boolean): void {
    this.menuOpen.set(open);
    this.document.body.classList.toggle('menu-open', open);
  }
}
