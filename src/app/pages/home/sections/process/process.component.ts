import { Component, Input } from '@angular/core';
import { Paso } from '../../../../core/models';
import { RevealDirective } from '../../../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../../../shared/section-header/section-header.component';

@Component({
  standalone: true,
  selector: 'app-process',
  imports: [RevealDirective, SectionHeaderComponent],
  templateUrl: './process.component.html',
  styleUrl: './process.component.css'
})
export class ProcessComponent {
  @Input({ required: true }) pasos: Paso[] = [];
}
