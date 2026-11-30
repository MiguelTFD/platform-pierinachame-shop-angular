import { Component, Input, signal } from '@angular/core';
import { FaqGroup } from '../../../../core/models';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';

/** Frequently asked questions accordion (single item open at a time). */
@Component({
  standalone: true,
  selector: 'app-faq',
  imports: [RevealDirective, SectionHeaderComponent],
  template: `
    <section class="faq" id="preguntas">
      <div class="container">
        <app-section-header eyebrow="Ayuda" title="Preguntas" highlight="frecuentes"
                            subtitle="Respuestas sobre reservas, evaluación y servicios." />
        <div class="faq-wrap">
          @for (group of groups; track group.title) {
            <div class="faq-group" data-reveal>
              <span class="eyebrow">{{ group.title }}</span>
              @for (item of group.questions; track item.question) {
                <div class="faq-item" [class.open]="openQuestion() === item.question">
                  <button type="button" [attr.aria-expanded]="openQuestion() === item.question"
                          (click)="toggle(item.question)">{{ item.question }}</button>
                  <div class="faq-answer">
                    <div><p>{{ item.answer }}</p></div>
                  </div>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </section>
  `
})
export class FaqComponent {
  @Input({ required: true }) groups: FaqGroup[] = [];

  protected readonly openQuestion = signal<string | null>(null);

  protected toggle(question: string): void {
    this.openQuestion.update((current) => (current === question ? null : question));
  }
}
