import { Component } from '@angular/core';
import { buildWhatsappUrl } from '../../core/format';
import {
  MAPS_URL, STUDIO_ADDRESS, STUDIO_HOURS, WHATSAPP_DISPLAY, WHATSAPP_NUMBER,
} from '../../data/site.data';
import { SiteFooterComponent } from '../../layout/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../layout/site-header/site-header.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../shared/section-header/section-header.component';

@Component({
  standalone: true,
  selector: 'app-contact',
  imports: [SiteHeaderComponent, SiteFooterComponent, SectionHeaderComponent, RevealDirective],
  templateUrl: './contact.component.html'
})
export class ContactComponent {
  protected readonly address = STUDIO_ADDRESS;
  protected readonly hours = STUDIO_HOURS;
  protected readonly mapsUrl = MAPS_URL;
  protected readonly whatsappUrl = buildWhatsappUrl(WHATSAPP_NUMBER);
  protected readonly whatsappDisplay = WHATSAPP_DISPLAY;
}
