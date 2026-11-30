import { Component, afterNextRender, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth.service';
import { calculateCommission, formatCurrency } from '../../../core/format';
import { ServiceItem, serviceCategoryLabel } from '../../../core/models';
import { ServicesService } from '../../../core/services.service';
import { COMMISSION_RATE } from '../../../data/users.data';

/** Services assigned to the signed-in specialist via GET /api/v1/services/by-specialist/{id}. */
@Component({
  standalone: true,
  selector: 'app-my-services-view',
  template: `
    <p class="hello">Estos son los servicios activos asignados a tu perfil.</p>
    <div class="table-wrap">
      <table class="tabla-movil">
        <thead><tr><th>Servicio</th><th>Categoría</th><th>Duración</th><th>Precio</th><th>Tu comisión</th></tr></thead>
        <tbody>
          @for (service of myServices(); track service.id) {
            @let photo = services.imageUrlOf(service);
            <tr>
              <td data-label="Servicio">
                <div class="service-cell">
                  @if (photo) {
                    <img class="service-thumb" [src]="photo" [alt]="service.name" loading="lazy">
                  } @else {
                    <span class="service-thumb empty-thumb" aria-hidden="true"><i class="fa-solid fa-scissors"></i></span>
                  }
                  <b>{{ service.name }}</b>
                </div>
              </td>
              <td data-label="Categoría">{{ categoryLabel(service) }}</td>
              <td data-label="Duración">{{ service.durationMinutes }} min</td>
              <td data-label="Precio">{{ formatCurrency(service.price) }}</td>
              <td data-label="Tu comisión">{{ formatCurrency(calculateCommission(service.price)) }}</td>
            </tr>
          } @empty {
            <tr><td colspan="5" class="mini">Aún no tienes servicios asignados. Pídele a la administradora que los asigne en <b>Categorías y asignaciones</b>.</td></tr>
          }
        </tbody>
      </table>
    </div>
    <p class="mini">Comisión provisional: {{ commissionPercent }} % de cada servicio atendido.</p>
  `
})
export class MyServicesViewComponent {
  private readonly auth = inject(AuthService);
  protected readonly services = inject(ServicesService);
  protected readonly commissionPercent = COMMISSION_RATE * 100;
  protected readonly formatCurrency = formatCurrency;
  protected readonly calculateCommission = calculateCommission;
  protected readonly categoryLabel = serviceCategoryLabel;

  protected readonly myServices = signal<ServiceItem[]>([]);

  constructor() {
    afterNextRender(() => {
      const specialistId = this.auth.session()?.specialistId;
      if (!specialistId) return;
      void this.services.getBySpecialist(specialistId)
        .then((list) => this.myServices.set(list))
        .catch(() => this.myServices.set([]));
    });
  }
}
