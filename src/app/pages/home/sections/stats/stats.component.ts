import { Component, Input } from '@angular/core';
import { StatItem } from '../../../../core/models';
import { CountUpDirective } from '../../../../shared/count-up.directive';
import { RevealDirective } from '../../../../shared/reveal.directive';

/** Animated studio metrics strip. */
@Component({
  standalone: true,
  selector: 'app-stats',
  imports: [CountUpDirective, RevealDirective],
  template: `
    <section class="stats-section">
      <div class="container stats">
        @for (stat of stats; track stat.label; let i = $index) {
          <div data-reveal [style.--delay]="i * 0.1 + 's'">
            <b [appCountUp]="stat.value" [decimals]="stat.decimals ?? 0">0</b><span>{{ stat.label }}</span>
          </div>
        }
      </div>
    </section>
  `
})
export class StatsComponent {
  @Input({ required: true }) stats: StatItem[] = [];
}
