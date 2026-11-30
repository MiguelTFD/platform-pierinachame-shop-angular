import { Component, DestroyRef, ElementRef, afterNextRender, inject } from '@angular/core';
import { ScrollSpyService } from '../../core/scroll-spy.service';
import {
  FAQ_GROUPS, MARQUEE_ITEMS, PROCESS_STEPS, SERVICE_CATEGORIES, STUDIO_STATS,
  TESTIMONIALS, TESTIMONIAL_FILTERS, TRANSFORMATIONS,
} from '../../data/site.data';
import { SiteFooterComponent } from '../../layout/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../layout/site-header/site-header.component';
import { BookingComponent } from './sections/booking/booking.component';
import { FaqComponent } from './sections/faq/faq.component';
import { HeroComponent } from './sections/hero/hero.component';
import { MarqueeComponent } from './sections/marquee/marquee.component';
import { ProcessComponent } from './sections/process/process.component';
import { ServicesSliderComponent } from './sections/services-slider/services-slider.component';
import { StatsComponent } from './sections/stats/stats.component';
import { TestimonialsComponent } from './sections/testimonials/testimonials.component';
import { TransformationsComponent } from './sections/transformations/transformations.component';

/** Home landing page composing all public sections. */
@Component({
  standalone: true,
  selector: 'app-home',
  imports: [
    SiteHeaderComponent, SiteFooterComponent, HeroComponent, MarqueeComponent, StatsComponent,
    ServicesSliderComponent, ProcessComponent, TransformationsComponent, TestimonialsComponent,
    FaqComponent, BookingComponent
  ],
  template: `
    <app-site-header [showLogin]="true" />

    <app-hero />
    <app-marquee [items]="marqueeItems" />
    <app-stats [stats]="stats" />
    <app-services-slider [categories]="categories" />
    <app-process [steps]="steps" />
    <app-transformations [items]="transformations" />
    <app-testimonials [testimonials]="testimonials" [filters]="testimonialFilters" />
    <app-faq [groups]="faqGroups" />
    <!-- ngSkipHydration: booking reads client-side appointments and team data from browser storage -->
    <app-booking ngSkipHydration />

    <app-site-footer />
  `
})
export class HomeComponent {
  protected readonly marqueeItems = MARQUEE_ITEMS;
  protected readonly stats = STUDIO_STATS;
  protected readonly categories = SERVICE_CATEGORIES;
  protected readonly steps = PROCESS_STEPS;
  protected readonly transformations = TRANSFORMATIONS;
  protected readonly testimonials = TESTIMONIALS;
  protected readonly testimonialFilters = TESTIMONIAL_FILTERS;
  protected readonly faqGroups = FAQ_GROUPS;

  constructor() {
    const spy = inject(ScrollSpyService);
    const host = inject(ElementRef<HTMLElement>).nativeElement;
    const destroyRef = inject(DestroyRef);

    afterNextRender(() => {
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) spy.activeSection.set(entry.target.id);
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      host.querySelectorAll('section[id]').forEach((section: Element) => observer.observe(section));

      destroyRef.onDestroy(() => {
        observer.disconnect();
        spy.activeSection.set('');
      });
    });
  }
}
