import { Component, Input } from '@angular/core';
import { RevealDirective } from '../reveal.directive';

/** Reusable section header. */
@Component({
  standalone: true,
  selector: 'app-section-header',
  imports: [RevealDirective],
  template: `
    <div class="section-header" data-reveal>
      <span class="eyebrow">{{ eyebrow }}</span>
      <h2>{{ title }} <em>{{ highlight }}</em></h2>
      @if (subtitle) {
        <p>{{ subtitle }}</p>
      }
    </div>
  `
})
export class SectionHeaderComponent {
  @Input({ required: true }) eyebrow!: string;
  @Input({ required: true }) title!: string;
  @Input() highlight = '';
  @Input() subtitle = '';
}
