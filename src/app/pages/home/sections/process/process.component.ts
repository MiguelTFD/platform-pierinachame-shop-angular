import { Component, Input } from '@angular/core';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';

/** Numbered workflow steps section. */
@Component({
  standalone: true,
  selector: 'app-process',
  imports: [RevealDirective, SectionHeaderComponent],
  template: `
    <section class="dark" id="proceso">
      <div class="container">
        <app-section-header eyebrow="Proceso" title="Cómo" highlight="trabajamos" />
        <div class="steps">
          @for (step of steps; track step; let i = $index) {
            <div class="step" data-reveal [style.--delay]="i * 0.1 + 's'"><b>{{ i + 1 }}</b>{{ step }}</div>
          }
        </div>
      </div>
    </section>
  `
})
export class ProcessComponent {
  @Input({ required: true }) steps: string[] = [];
}
