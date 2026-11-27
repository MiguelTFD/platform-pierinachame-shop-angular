import { Component, DestroyRef, HostListener, Input, afterNextRender, inject, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { ScrollSpyService } from '../../core/scroll-spy.service';

const UMBRAL_SCROLL_PX = 40;
const BREAKPOINT_MOVIL_PX = 900;

/**
 * Header reutilizable para todas las páginas de la web.
 */
@Component({
  standalone: true,
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './site-header.component.html'
})
export class SiteHeaderComponent {
  @Input() mostrarLogin = false;
  @Input() ctaTexto = 'Reservar cita';
  @Input() ctaFragment = 'reservar';
  @Input() ctaPrimario = true;

  protected readonly spy = inject(ScrollSpyService);
  private readonly document = inject(DOCUMENT);

  protected readonly menuAbierto = signal(false);
  protected readonly conScroll = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => this.conScroll.set(scrollY > UMBRAL_SCROLL_PX));
    destroyRef.onDestroy(() => this.document.body.classList.remove('menu-open'));
  }

  @HostListener('window:scroll')
  alHacerScroll(): void {
    this.conScroll.set(scrollY > UMBRAL_SCROLL_PX);
  }

  @HostListener('window:keydown.escape')
  alPresionarEscape(): void {
    this.abrirMenu(false);
  }

  @HostListener('window:resize')
  alCambiarTamano(): void {
    if (innerWidth > BREAKPOINT_MOVIL_PX) this.abrirMenu(false);
  }

  protected abrirMenu(abrir: boolean): void {
    this.menuAbierto.set(abrir);
    this.document.body.classList.toggle('menu-open', abrir);
  }
}
