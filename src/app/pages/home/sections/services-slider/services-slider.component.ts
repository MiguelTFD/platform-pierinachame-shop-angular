import { Component, DestroyRef, ElementRef, Input, OnInit, inject, signal, viewChild, viewChildren } from '@angular/core';
import { ServiceCategory } from '../../../../core/models';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';

const HIDDEN_OFFSET_LIMIT = 3;
const STEP_DELAY_MS = 170;
const DRAG_THRESHOLD_PX = 8;
const SWIPE_THRESHOLD_PX = 45;

/**
 * 3D service categories carousel.
 * Each card holds a relative offset: 0 = center, -1/1 = sides, ±3 = hidden.
 */
@Component({
  standalone: true,
  selector: 'app-services-slider',
  imports: [RevealDirective, SectionHeaderComponent],
  templateUrl: './services-slider.component.html'
})
export class ServicesSliderComponent implements OnInit {
  @Input({ required: true }) categories: ServiceCategory[] = [];

  protected readonly positions = signal<number[]>([]);
  protected readonly activeIndex = signal(0);
  protected readonly isDragging = signal(false);

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly cards = viewChildren<ElementRef<HTMLElement>>('card');

  private stepTimer?: ReturnType<typeof setTimeout>;
  private pointerStartX: number | null = null;
  private didDrag = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.stepTimer));
  }

  ngOnInit(): void {
    const count = this.categories.length;
    this.positions.set(this.categories.map((_, index) => (index > count / 2 ? index - count : index)));
  }

  protected isHidden(index: number): boolean {
    return Math.abs(this.positions()[index]) >= HIDDEN_OFFSET_LIMIT;
  }

  private step(direction: number): void {
    const nextPositions = [...this.positions()];
    const entryEdge = direction > 0 ? HIDDEN_OFFSET_LIMIT : -HIDDEN_OFFSET_LIMIT;
    const toTeleport: number[] = [];

    nextPositions.forEach((pos, index) => {
      if (Math.abs(pos) >= HIDDEN_OFFSET_LIMIT && pos !== entryEdge) {
        nextPositions[index] = entryEdge;
        toTeleport.push(index);
      }
    });
    if (toTeleport.length) {
      const elements = this.cards();
      toTeleport.forEach((index) => {
        const el = elements[index].nativeElement;
        el.classList.add('no-move');
        el.style.setProperty('--d', String(entryEdge));
        el.style.setProperty('--ad', String(HIDDEN_OFFSET_LIMIT));
      });
      void this.viewport().nativeElement.offsetWidth;
      toTeleport.forEach((index) => elements[index].nativeElement.classList.remove('no-move'));
    }

    const count = nextPositions.length;
    this.positions.set(nextPositions.map((pos) => pos - direction));
    this.activeIndex.update((current) => (current + direction + count) % count);
  }

  protected goTo(targetIndex: number): void {
    clearTimeout(this.stepTimer);
    const count = this.categories.length;
    const forward = (targetIndex - this.activeIndex() + count) % count;
    const backward = count - forward;
    const direction = forward <= backward ? 1 : -1;
    let remaining = Math.min(forward, backward);

    const next = () => {
      if (remaining-- <= 0) return;
      this.step(direction);
      this.stepTimer = setTimeout(next, STEP_DELAY_MS);
    };
    next();
  }

  protected move(direction: number): void {
    const count = this.categories.length;
    this.goTo((this.activeIndex() + direction + count) % count);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowRight') { event.preventDefault(); this.move(1); }
    if (event.key === 'ArrowLeft') { event.preventDefault(); this.move(-1); }
  }

  protected onPointerDown(event: PointerEvent): void {
    this.pointerStartX = event.clientX;
    this.didDrag = false;
  }

  protected onPointerMove(event: PointerEvent): void {
    if (this.pointerStartX === null) return;
    if (Math.abs(event.clientX - this.pointerStartX) > DRAG_THRESHOLD_PX) {
      this.didDrag = true;
      this.isDragging.set(true);
    }
  }

  protected onPointerUp(event: PointerEvent): void {
    if (this.pointerStartX === null) return;
    const deltaX = event.clientX - this.pointerStartX;
    this.pointerStartX = null;
    this.isDragging.set(false);
    if (Math.abs(deltaX) > SWIPE_THRESHOLD_PX) this.move(deltaX < 0 ? 1 : -1);
  }

  protected onPointerCancel(): void {
    this.pointerStartX = null;
    this.isDragging.set(false);
  }

  protected onPointerLeave(event: PointerEvent): void {
    if (event.pointerType === 'mouse') this.onPointerUp(event);
  }

  protected onCardClick(index: number): void {
    if (this.didDrag) { this.didDrag = false; return; }
    const offset = this.positions()[index];
    if (offset !== 0 && Math.abs(offset) < HIDDEN_OFFSET_LIMIT) this.goTo(index);
  }
}
