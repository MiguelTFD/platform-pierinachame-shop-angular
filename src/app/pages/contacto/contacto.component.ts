import { Component } from '@angular/core';
import { enlaceWhatsapp } from '../../core/formato';
import { DIRECCION, HORARIO, MAPS_URL, WHATSAPP, WHATSAPP_TEXTO } from '../../data/sitio.data';
import { SiteFooterComponent } from '../../layout/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../layout/site-header/site-header.component';
import { RevealDirective } from '../../shared/reveal.directive';
import { SectionHeaderComponent } from '../../shared/section-header/section-header.component';

@Component({
  standalone: true,
  selector: 'app-contacto',
  imports: [SiteHeaderComponent, SiteFooterComponent, SectionHeaderComponent, RevealDirective],
  templateUrl: './contacto.component.html'
})
export class ContactoComponent {
  protected readonly direccion = DIRECCION;
  protected readonly horario = HORARIO;
  protected readonly mapsUrl = MAPS_URL;
  protected readonly whatsappUrl = enlaceWhatsapp(WHATSAPP);
  protected readonly whatsappTexto = WHATSAPP_TEXTO;
}
