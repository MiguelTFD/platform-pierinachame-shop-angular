import { Component, Input } from '@angular/core';
import { Transformation } from '../../../../core/models';
import { BeforeAfterComponent } from '../../../../shared/before-after/before-after.component';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';

/** Before/after transformations gallery. */
@Component({
  standalone: true,
  selector: 'app-transformations',
  imports: [BeforeAfterComponent, RevealDirective, SectionHeaderComponent],
  template: `
    <section id="transformaciones">
      <div class="container">
        <app-section-header eyebrow="Resultados reales" title="Nuestras" highlight="transformaciones"
                            subtitle="Desliza para comparar el antes y el después." />
        <div class="grid-3">
          @for (item of items; track item.title; let i = $index) {
            <app-before-after data-reveal [style.--delay]="(i % 3) * 0.1 + 's'"
                              [title]="item.title" [description]="item.description"
                              [before]="item.before" [after]="item.after" />
          }
        </div>
      </div>
    </section>
  `
})
export class TransformationsComponent {
  @Input({ required: true }) items: Transformation[] = [];
}
