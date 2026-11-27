import { Component, computed, inject, signal } from '@angular/core';
import { CitasService } from '../../../core/citas.service';
import { normalizarBarras } from '../../../core/estadisticas';
import { fechaCorta, horaAMPM, hoyISO, inicioSemana } from '../../../core/fechas';
import { compararCitaCronologica, soles } from '../../../core/formato';
import { Cita, CitaPagada, METODOS_PAGO, esMetodoPago, estaPagada } from '../../../core/models';
import { ProfesionalesService } from '../../../core/profesionales.service';

/** Caja: lo cobrado y lo que falta cobrar */
@Component({
  standalone: true,
  selector: 'app-caja-view',
  template: `
    <div class="stats">
      <div class="stat"><span>Cobrado hoy</span><b>{{ soles(cobradoHoy()) }}</b></div>
      <div class="stat"><span>Cobrado esta semana</span><b>{{ soles(cobradoSemana()) }}</b></div>
      <div class="stat"><span>Cobrado este mes</span><b>{{ soles(cobradoMes()) }}</b></div>
      <div class="stat"><span>Por cobrar</span><b>{{ soles(porCobrarTotal()) }}</b></div>
    </div>

    <div class="panel-box">
      <div class="cat-sub">
        <h2>Por cobrar</h2>
        <label class="check">
          <input type="checkbox" [checked]="conProximas()" (change)="conProximas.set(!conProximas())">
          <span>Incluir citas de días siguientes (adelantos)</span>
        </label>
      </div>
      <p class="mini">
        {{ conProximas() ? 'Todas las citas sin pago, también las que aún no llegan.' : 'Citas de hoy o días anteriores que aún no tienen pago. Las de días siguientes se ven en Agenda y Citas.' }}
      </p>
      @if (porCobrar().length) {
        <div class="table-wrap plano">
          <table class="tabla-movil">
            <thead><tr><th>Día</th><th>Clienta</th><th>Servicio</th><th>Profesional</th><th>Monto</th><th>Método</th><th></th></tr></thead>
            <tbody>
              @for (c of porCobrar(); track c.id) {
                <tr>
                  <td data-label="Día">{{ fechaCorta(c.fecha) }}<br><span class="mini">{{ horaAMPM(c.hora) }}</span></td>
                  <td data-label="Clienta">{{ c.nombre }}</td>
                  <td data-label="Servicio">{{ c.servicio }}</td>
                  <td data-label="Profesional">{{ profesionales.nombre(c.profesionalId) }}</td>
                  <td data-label="Monto"><b>{{ soles(c.precio) }}</b></td>
                  <td data-label="Método">
                    <select class="campo" #metodo [attr.aria-label]="'Método de pago de ' + c.nombre">
                      @for (m of metodos; track m) { <option [value]="m">{{ m }}</option> }
                    </select>
                  </td>
                  <td class="acc"><button class="btn-sm" type="button" (click)="cobrar(c, metodo.value)">Cobrar</button></td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      } @else {
        <p class="mini">Todo está cobrado. 🎉</p>
      }
    </div>

    <div class="panel-grid-2">
      <div class="panel-box">
        <h2>Este mes por método</h2>
        @for (m of porMetodo(); track m.etiqueta) {
          <div class="barra-fila">
            <span>{{ m.etiqueta }}</span>
            <div class="barra"><i [style.width.%]="m.porcentaje"></i></div>
            <b>{{ soles(m.valor) }}</b>
          </div>
        }
      </div>
      <div class="panel-box">
        <h2>Últimos pagos</h2>
        @for (c of ultimosPagos(); track c.id) {
          <div class="cita">
            <time>{{ fechaCorta(c.pago.fecha) }}</time>
            <div class="cita-txt"><b>{{ c.nombre }}</b><span>{{ c.servicio }} · {{ c.pago.metodo }}</span></div>
            <b>{{ soles(c.pago.monto) }}</b>
          </div>
        } @empty {
          <p class="mini">Aún no hay pagos.</p>
        }
      </div>
    </div>
  `
})
export class CajaViewComponent {
  private readonly citas = inject(CitasService);
  protected readonly profesionales = inject(ProfesionalesService);

  protected readonly metodos = METODOS_PAGO;
  protected readonly soles = soles;
  protected readonly fechaCorta = fechaCorta;
  protected readonly horaAMPM = horaAMPM;

  private readonly hoy = hoyISO();
  private readonly semana = inicioSemana(this.hoy);
  private readonly mes = this.hoy.slice(0, 7);

  /** Si está marcado, también se pueden cobrar citas futuras (adelantos) */
  protected readonly conProximas = signal(false);

  private readonly pagadas = computed<CitaPagada[]>(() => this.citas.lista().filter(estaPagada));

  protected readonly cobradoHoy = computed(() => this.sumarEnRango(this.hoy, this.hoy));
  protected readonly cobradoSemana = computed(() => this.sumarEnRango(this.semana, this.hoy));
  protected readonly cobradoMes = computed(() => this.sumarEnRango(`${this.mes}-01`, this.hoy));

  protected readonly porCobrar = computed(() =>
    this.citas.lista()
      .filter((c) => !c.pago && c.estado !== 'cancelada' && (this.conProximas() || c.fecha <= this.hoy) && c.precio > 0)
      .sort(compararCitaCronologica));

  protected readonly porCobrarTotal = computed(() => this.porCobrar().reduce((t, c) => t + c.precio, 0));

  protected readonly ultimosPagos = computed(() =>
    [...this.pagadas()]
      .sort((a, b) => (b.pago.fecha + b.hora).localeCompare(a.pago.fecha + a.hora))
      .slice(0, 8));

  protected readonly porMetodo = computed(() => {
    const delMes = this.pagadas().filter((c) => c.pago.fecha.startsWith(this.mes));
    return normalizarBarras(
      this.metodos.map((etiqueta) => ({
        etiqueta,
        valor: delMes.filter((c) => c.pago.metodo === etiqueta).reduce((t, c) => t + c.pago.monto, 0),
      })),
    );
  });

  private sumarEnRango(desde: string, hasta: string): number {
    return this.pagadas()
      .filter((c) => c.pago.fecha >= desde && c.pago.fecha <= hasta)
      .reduce((t, c) => t + c.pago.monto, 0);
  }

  protected cobrar(c: Cita, metodo: string): void {
    if (esMetodoPago(metodo)) this.citas.cobrar(c.id, metodo);
  }
}
