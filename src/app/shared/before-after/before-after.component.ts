import { Component, Input, signal } from '@angular/core';
import { readEventValue } from '../../core/validators';

/** Interactive before/after comparison slider. */
@Component({
  standalone: true,
  selector: 'app-before-after',
  host: { class: 'transformation' },
  template: `
    <div class="compare" [style.--split]="split() + '%'">
      <div class="before" [style.background-image]="'url(' + before + ')'"><span>Antes</span></div>
      <div class="after" [style.background-image]="'url(' + after + ')'"><span>Después</span></div>
      <i></i>
      <input type="range" min="0" max="100" [value]="split()"
             (input)="onMove($event)" aria-label="Comparar antes y después">
    </div>
    <h3>{{ title }}</h3>
    <p>{{ description }}</p>
  `
})
export class BeforeAfterComponent {
  @Input({ required: true }) title!: string;
  @Input() description = '';
  @Input({ required: true }) before!: string;
  @Input({ required: true }) after!: string;

  protected readonly split = signal(50);

  protected onMove(event: Event): void {
    this.split.set(Number(readEventValue(event)));
  }
}
