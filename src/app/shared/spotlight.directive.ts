import { Directive, ElementRef, HostListener, inject } from '@angular/core';

@Directive({
  standalone: true,
  selector: '.card'
})
export class SpotlightDirective {
  private readonly element = inject(ElementRef<HTMLElement>).nativeElement;

  @HostListener('pointermove', ['$event'])
  onPointerMove(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') return;
    const rect = this.element.getBoundingClientRect();
    this.element.style.setProperty('--mx', event.clientX - rect.left + 'px');
    this.element.style.setProperty('--my', event.clientY - rect.top + 'px');
  }
}
