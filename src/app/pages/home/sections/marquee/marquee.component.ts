import { Component, Input } from '@angular/core';

/** Infinite horizontal marquee banner. */
@Component({
  standalone: true,
  selector: 'app-marquee',
  template: `
    <div class="marquee">
      <div>
        @for (item of items; track $index) {
          <span>{{ item }}</span>
        }
        @for (item of items; track $index) {
          <span aria-hidden="true">{{ item }}</span>
        }
      </div>
    </div>
  `
})
export class MarqueeComponent {
  @Input({ required: true }) items: string[] = [];
}
