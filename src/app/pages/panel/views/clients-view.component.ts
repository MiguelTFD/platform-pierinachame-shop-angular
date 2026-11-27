import { Component, computed, inject, input, signal } from '@angular/core';
import { ClientSummary, summarizeClients } from '../../../core/analytics';
import { AppointmentsService } from '../../../core/appointments.service';
import { AuthService } from '../../../core/auth.service';
import { shortDate, todayISO } from '../../../core/dates';
import { buildPeruWhatsappUrl, formatCurrency } from '../../../core/format';
import { readEventValue } from '../../../core/validators';

/** Clients directory derived from appointments. Professionals only see their own scope. */
@Component({
  standalone: true,
  selector: 'app-clients-view',
  template: `
    <div class="bar">
      <input class="campo" type="search" placeholder="Buscar por nombre o celular" (input)="searchQuery.set(readValue($event))">
      <p>{{ filteredClients().length }} clientas</p>
    </div>

    <div class="table-wrap">
      <table class="tabla-movil">
        <thead><tr><th>Clienta</th><th>Visitas</th><th>Última visita</th><th>Próxima cita</th><th>Total</th><th></th></tr></thead>
        <tbody>
          @for (client of filteredClients(); track client.phone) {
            <tr>
              <td data-label="Clienta"><b>{{ client.name }}</b><br><span class="mini">{{ client.phone }}</span></td>
              <td data-label="Visitas">{{ client.visits }}</td>
              <td data-label="Última visita">{{ client.lastVisit ? shortDate(client.lastVisit) : '—' }}</td>
              <td data-label="Próxima cita">{{ client.nextAppointment ? shortDate(client.nextAppointment) : '—' }}</td>
              <td data-label="Total">{{ formatCurrency(client.totalSpent) }}</td>
              <td class="acc">
                <a class="icon-btn" [href]="whatsappUrl(client.phone)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp a ' + client.name">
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
export class ClientsViewComponent {
  readonly onlyMine = input(false);

  private readonly appointments = inject(AppointmentsService);
  private readonly auth = inject(AuthService);
  protected readonly shortDate = shortDate;
  protected readonly formatCurrency = formatCurrency;
  protected readonly whatsappUrl = buildPeruWhatsappUrl;
  protected readonly readValue = readEventValue;
  protected readonly searchQuery = signal('');

  private readonly clients = computed<ClientSummary[]>(() => {
    const visible = this.appointments.items().filter((item) => !this.onlyMine() || this.auth.canView(item));
    return summarizeClients(visible, todayISO());
  });

  protected readonly filteredClients = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.clients().filter((client) =>
      !query || client.name.toLowerCase().includes(query) || client.phone.includes(query));
  });
}
