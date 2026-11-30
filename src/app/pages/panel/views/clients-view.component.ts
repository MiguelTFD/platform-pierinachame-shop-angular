import { Component, afterNextRender, computed, inject, input, signal } from '@angular/core';
import { ClientSummary, summarizeClients } from '../../../core/analytics';
import { getApiErrorMessage } from '../../../core/api-error';
import { AppointmentsService } from '../../../core/appointments.service';
import { ClientsService } from '../../../core/clients.service';
import { shortDate, todayISO } from '../../../core/dates';
import { buildPeruWhatsappUrl, formatCurrency } from '../../../core/format';
import { ClientProfile, isEntityActive } from '../../../core/models';
import { NotificationsService } from '../../../core/notifications.service';
import { readEventValue } from '../../../core/validators';
import { ClientDrawerComponent } from '../drawers/client-drawer.component';

/**
 * Clients view:
 * - Admin (`onlyMine = false`): list, register, inspect detail, and activate/deactivate clients.
 * - Specialist (`onlyMine = true`): clients derived from her paid appointments.
 */
@Component({
  standalone: true,
  selector: 'app-clients-view',
  imports: [ClientDrawerComponent],
  template: `
    <div class="bar">
      <input class="campo" type="search" placeholder="Buscar por nombre, correo o celular" (input)="searchQuery.set(readValue($event))">
      <div class="filtros">
        <p>{{ onlyMine() ? filteredSpecialistClients().length : filteredAdminClients().length }} clientas</p>
        @if (!onlyMine()) {
          <button class="btn-sm" type="button" (click)="openDrawer(null)">
            <i class="fa-solid fa-plus"></i> Nueva clienta
          </button>
        }
      </div>
    </div>

    @if (onlyMine()) {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead><tr><th>Clienta</th><th>Visitas</th><th>Última visita</th><th>Próxima cita</th><th>Total</th><th></th></tr></thead>
          <tbody>
            @for (client of filteredSpecialistClients(); track client.phone || client.email) {
              <tr>
                <td data-label="Clienta"><b>{{ client.name }}</b><br><span class="mini">{{ client.phone || client.email }}</span></td>
                <td data-label="Visitas">{{ client.visits }}</td>
                <td data-label="Última visita">{{ client.lastVisit ? shortDate(client.lastVisit) : '—' }}</td>
                <td data-label="Próxima cita">{{ client.nextAppointment ? shortDate(client.nextAppointment) : '—' }}</td>
                <td data-label="Total">{{ formatCurrency(client.totalSpent) }}</td>
                <td class="acc">
                  @if (client.phone) {
                    <a class="icon-btn" [href]="whatsappUrl(client.phone)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp a ' + client.name">
                      <i class="fa-brands fa-whatsapp"></i>
                    </a>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="mini">No se encontraron clientas.</td></tr>
            }
          </tbody>
        </table>
      </div>
    } @else {
      <div class="table-wrap">
        <table class="tabla-movil">
          <thead><tr><th>Clienta</th><th>Correo</th><th>Celular</th><th>Dirección</th><th>Estado</th><th></th></tr></thead>
          <tbody>
            @for (client of filteredAdminClients(); track client.id) {
              <tr>
                <td data-label="Clienta"><b>{{ client.firstName }} {{ client.lastName }}</b><br><span class="mini">#{{ client.id }}</span></td>
                <td data-label="Correo">{{ client.email }}</td>
                <td data-label="Celular">{{ client.phoneNumber }}</td>
                <td data-label="Dirección">{{ client.address || '—' }}</td>
                <td data-label="Estado">
                  <span class="tag" [class.on]="isActive(client)" [class.off]="!isActive(client)">
                    {{ isActive(client) ? 'Activa' : 'Inactiva' }}
                  </span>
                </td>
                <td class="acc">
                  <button class="icon-btn" type="button" [attr.aria-label]="'Ver detalle de ' + client.firstName" (click)="openDrawer(client.id)">
                    <i class="fa-regular fa-eye"></i>
                  </button>
                  @if (client.phoneNumber) {
                    <a class="icon-btn" [href]="whatsappUrl(client.phoneNumber)" target="_blank" rel="noopener" [attr.aria-label]="'WhatsApp a ' + client.firstName">
                      <i class="fa-brands fa-whatsapp"></i>
                    </a>
                  }
                  <button class="btn-sm btn-ghost" type="button" (click)="toggleClientActive(client)">
                    {{ isActive(client) ? 'Desactivar' : 'Reactivar' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="mini">No se encontraron clientas registradas.</td></tr>
            }
          </tbody>
        </table>
      </div>

      <app-client-drawer [open]="drawerOpen()" [clientId]="selectedClientId()" (close)="drawerOpen.set(false)" />
    }
  `
})
export class ClientsViewComponent {
  readonly onlyMine = input(false);

  private readonly clientsService = inject(ClientsService);
  private readonly appointments = inject(AppointmentsService);
  private readonly notifications = inject(NotificationsService);

  protected readonly shortDate = shortDate;
  protected readonly formatCurrency = formatCurrency;
  protected readonly whatsappUrl = buildPeruWhatsappUrl;
  protected readonly readValue = readEventValue;
  protected readonly isActive = isEntityActive;

  protected readonly searchQuery = signal('');
  protected readonly drawerOpen = signal(false);
  protected readonly selectedClientId = signal<number | null>(null);

  private readonly specialistClients = computed<ClientSummary[]>(() =>
    summarizeClients(this.appointments.items(), todayISO()));

  protected readonly filteredSpecialistClients = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.specialistClients().filter((client) =>
      !query
      || client.name.toLowerCase().includes(query)
      || client.phone.includes(query)
      || client.email.toLowerCase().includes(query));
  });

  protected readonly filteredAdminClients = computed(() => {
    const query = this.searchQuery().trim().toLowerCase();
    return this.clientsService.items().filter((client) => {
      const fullName = `${client.firstName} ${client.lastName}`.toLowerCase();
      return !query
        || fullName.includes(query)
        || client.email.toLowerCase().includes(query)
        || (client.phoneNumber ?? '').includes(query);
    });
  });

  constructor() {
    afterNextRender(() => {
      if (!this.onlyMine()) {
        void this.clientsService.loadAll().catch(() => undefined);
      }
    });
  }

  protected openDrawer(clientId: number | null): void {
    this.selectedClientId.set(clientId);
    this.drawerOpen.set(true);
  }

  protected async toggleClientActive(client: ClientProfile): Promise<void> {
    const next = !isEntityActive(client);
    try {
      await this.clientsService.setActive(client.id, next);
    } catch (error) {
      this.notifications.show('Error al actualizar clienta', getApiErrorMessage(error));
    }
  }
}
