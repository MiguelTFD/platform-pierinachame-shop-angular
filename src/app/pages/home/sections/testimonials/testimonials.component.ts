import { Component, Input, signal } from '@angular/core';
import { Testimonial } from '../../../../core/models';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';
import { SpotlightDirective } from '../../../../shared/spotlight.directive';

/** Filterable client testimonials grid. */
@Component({
  standalone: true,
  selector: 'app-testimonials',
  imports: [RevealDirective, SectionHeaderComponent, SpotlightDirective],
  template: `
    <section class="dark" id="testimonios">
      <div class="container">
        <app-section-header eyebrow="Testimonios" title="Lo que dicen" highlight="nuestras clientas" />

        <div class="tabs" data-reveal>
          @for (filter of filters; track filter.id) {
            <button type="button" class="tab" [class.on]="activeFilter() === filter.id" (click)="activeFilter.set(filter.id)">
              {{ filter.label }}
            </button>
          }
        </div>

        <div class="grid-3 reviews-grid">
          @for (item of testimonials; track item.author; let i = $index) {
            <div class="card review" data-reveal [style.--delay]="(i % 3) * 0.1 + 's'"
                 [class.hidden]="!isVisible(item)">
              <div class="stars">★★★★★</div>
              <p>“{{ item.text }}”</p>
              <div class="author"><i>{{ item.initials }}</i>{{ item.author }}</div>
            </div>
          }
        </div>
      </div>
    </section>
  `
})
export class TestimonialsComponent {
  @Input({ required: true }) testimonials: Testimonial[] = [];
  @Input({ required: true }) filters: { id: string; label: string }[] = [];

  protected readonly activeFilter = signal('all');

  protected isVisible(item: Testimonial): boolean {
    return this.activeFilter() === 'all' || item.categories.includes(this.activeFilter());
  }
}
