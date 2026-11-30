import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { buildWhatsappUrl } from '../../core/format';
import {
  MAPS_URL, STUDIO_ADDRESS, STUDIO_EMAIL, STUDIO_HOURS, WHATSAPP_DISPLAY, WHATSAPP_NUMBER,
} from '../../data/site.data';

/** Reusable public site footer. */
@Component({
  standalone: true,
  selector: 'app-site-footer',
  imports: [RouterLink],
  template: `
    <footer>
      <div class="container">
        <div class="footer-grid">
          <div>
            <a routerLink="/" fragment="inicio" class="logo">Pierina <span>Chame</span></a>
            <p>Somos un Estudio, especializado en cejas, pestañas y micropigmentación
              <i class="fa-solid fa-heart footer-heart" aria-hidden="true"></i></p>
          </div>
          <div>
            <h4>Visítanos</h4>
            <ul>
              <li><a [href]="mapsUrl" target="_blank" rel="noopener">{{ address }} (Ver mapa)</a></li>
              <li>Junín, Perú</li>
            </ul>
          </div>
          <div>
            <h4>Horario</h4>
            <ul>
              <li>{{ hours }}</li>
            </ul>
          </div>
          <div>
            <h4>Escríbenos</h4>
            <ul>
              <li><a [href]="whatsappUrl" target="_blank" rel="noopener">WhatsApp: {{ whatsappDisplay }}</a></li>
              <li><a [href]="'mailto:' + email">{{ email }}</a></li>
            </ul>
          </div>
        </div>
        <p class="copyright">© {{ year }} Pierina Chame Studio · Todos los derechos reservados</p>
      </div>
    </footer>
  `
})
export class SiteFooterComponent {
  protected readonly mapsUrl = MAPS_URL;
  protected readonly address = STUDIO_ADDRESS;
  protected readonly hours = STUDIO_HOURS;
  protected readonly whatsappUrl = buildWhatsappUrl(WHATSAPP_NUMBER);
  protected readonly whatsappDisplay = WHATSAPP_DISPLAY;
  protected readonly email = STUDIO_EMAIL;
  protected readonly year = new Date().getFullYear();
}
