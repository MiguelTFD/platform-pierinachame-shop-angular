import { Component, computed, inject } from '@angular/core';
import { AuthService } from '../../../core/auth.service';
import { calculateCommission, formatCurrency } from '../../../core/format';
import { ServicesService } from '../../../core/services.service';
import { COMMISSION_RATE } from '../../../data/users.data';

/** Services assigned to the signed-in professional according to her categories. */
@Component({
  standalone: true,
  selector: 'app-my-services-view',
  template: `
    <p class="hello">Estos son los servicios de tus categorías: {{ categories().join(', ') || '—' }}.</p>
    <div class="table-wrap">
      <table class="tabla-movil">
        <thead><tr><th>Servicio</th><th>Categoría</th><th>Duración</th><th>Precio</th><th>Tu comisión</th></tr></thead>
        <tbody>
          @for (service of myServices(); track service.id) {
            <tr>
              <td data-label="Servicio"><b>{{ service.name }}</b></td>
              <td data-label="Categoría">{{ service.category }}</td>
              <td data-label="Duración">{{ service.duration }} min</td>
              <td data-label="Precio">{{ formatCurrency(service.price) }}</td>
              <td data-label="Tu comisión">{{ formatCurrency(calculateCommission(service.price)) }}</td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="mini">Aún no tienes servicios asignados. Pídele a la administradora que revise tus categorías.</td></tr>
          }
        </tbody>
      </table>
    </div>
    <p class="mini">Comisión provisional: {{ commissionPercent }} % de cada servicio atendido.</p>
  `
})
export class MyServicesViewComponent {
  private readonly auth = inject(AuthService);
  private readonly services = inject(ServicesService);
  protected readonly commissionPercent = COMMISSION_RATE * 100;
  protected readonly formatCurrency = formatCurrency;
  protected readonly calculateCommission = calculateCommission;

  protected readonly categories = computed(() => this.auth.professional()?.categories ?? []);
  protected readonly myServices = computed(() =>
    this.services.activeItems().filter((service) => this.categories().includes(service.category)));
}
