import { Component, computed, inject, input, signal } from '@angular/core';
import { AuthService } from '../../../core/auth.service';
import { CitasService } from '../../../core/citas.service';
import { ResumenClienta, resumirClientas } from '../../../core/estadisticas';
import { fechaCorta, hoyISO } from '../../../core/fechas';
import { enlaceWhatsappPeru, soles } from '../../../core/formato';
import { leerValorEvento } from '../../../core/validadores';

/** Clientas (salen de las citas). La trabajadora solo ve las de sus categorías. */
@Component({
  standalone: true,
  selector: 'app-clientas-view',
  template: `
    <div class="bar">
      <input class="campo" type="search" placeholder="Buscar por nombre o celular" (input)="texto.set(leerValor($event))">
      <p>{{ filtradas().length }} clientas</p>
    </div>

    <div class="table-wrap">
      <table class="tabla-movil">
        <thead><tr><th>Clienta</th><th>Visitas</th><th>Última visita</th><th>Próxima cita</th><th>Total</th><th></th></tr></thead>
        <tbody>
          @for (c of filtradas(); track c.celular) {
            <tr>
              <td data-label="Clienta"><b>{{ c.nombre }}</b><br><span class="mini">{{ c.celular }}</span></td>
              <td data-label="Visitas">{{ c.visitas }}</td>
              <td data-label="Última visita">{{ c.ultima ? fechaCorta(c.ultima) : '—' }}</td>
              <td data-label="Próxima cita">{{ c.proxima ? fechaCorta(c.proxima) : '—' }}</td>
              <td data-label="Total">{{ soles(c.gastado) }}</td>
              <td class="acc">
                <a class="icon-btn" [href]="whatsapp(c.celular)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp a ' + c.nombre">
                  <i class="fa-brands fa-whatsapp"></i>
                </a>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="6" class="mini">No se encontraron clientas.</td></tr>
          }
        </tbody>
      </table>
    </div>
  `
})
export class ClientasViewComponent {
  /** true en "Mis clientas" de la profesional */
  readonly soloMias = input(false);

  private readonly citas = inject(CitasService);
  private readonly auth = inject(AuthService);
  protected readonly fechaCorta = fechaCorta;
  protected readonly soles = soles;
  protected readonly whatsapp = enlaceWhatsappPeru;
  protected readonly leerValor = leerValorEvento;
  protected readonly texto = signal('');

  private readonly clientas = computed<ResumenClienta[]>(() => {
    const visibles = this.citas.lista().filter((c) => !this.soloMias() || this.auth.puedeVer(c));
    return resumirClientas(visibles, hoyISO());
  });

  protected readonly filtradas = computed(() => {
    const t = this.texto().trim().toLowerCase();
    return this.clientas().filter((c) => !t || c.nombre.toLowerCase().includes(t) || c.celular.includes(t));
  });
}
