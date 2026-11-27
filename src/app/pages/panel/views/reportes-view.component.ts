import { Component, computed, inject, signal } from '@angular/core';
import { CitasService } from '../../../core/citas.service';
import { agruparConteo, agruparIngresos, normalizarBarras } from '../../../core/estadisticas';
import { ultimosMeses } from '../../../core/fechas';
import { soles } from '../../../core/formato';
import { ProfesionalesService } from '../../../core/profesionales.service';
import { leerValorEvento } from '../../../core/validadores';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';

/** Reportes del mes: ingresos, citas y servicios más pedidos */
@Component({
  standalone: true,
  selector: 'app-reportes-view',
  imports: [AvatarComponent],
  template: `
    <div class="bar">
      <select class="campo" (change)="mes.set(leerValor($event))" aria-label="Mes">
        @for (m of meses; track m.valor) { <option [value]="m.valor">{{ m.texto }}</option> }
      </select>
      <p>Solo cuenta citas atendidas y pagos registrados.</p>
    </div>

    <div class="stats">
      <div class="stat"><span>Ingresos</span><b>{{ soles(ingresos()) }}</b></div>
      <div class="stat"><span>Citas atendidas</span><b>{{ atendidas().length }}</b></div>
      <div class="stat"><span>Ticket promedio</span><b>{{ soles(ticket()) }}</b></div>
      <div class="stat"><span>Cancelaciones</span><b>{{ cancelacion() }} %</b></div>
    </div>

    <div class="panel-grid-2">
      <div class="panel-box">
        <h2>Ingresos por categoría</h2>
        @for (b of porCategoria(); track b.etiqueta) {
          <div class="barra-fila"><span>{{ b.etiqueta }}</span><div class="barra"><i [style.width.%]="b.porcentaje"></i></div><b>{{ soles(b.valor) }}</b></div>
        } @empty { <p class="mini">Sin datos este mes.</p> }
      </div>
      <div class="panel-box">
        <h2>Citas por profesional</h2>
        @for (b of porProfesional(); track b.etiqueta) {
          <div class="barra-fila">
            <span class="fila-avatar"><app-avatar [nombre]="b.etiqueta" [foto]="b.foto" [tamano]="26" />{{ b.etiqueta }}</span>
            <div class="barra"><i [style.width.%]="b.porcentaje"></i></div><b>{{ b.valor }} citas</b>
          </div>
        } @empty { <p class="mini">Sin datos este mes.</p> }
      </div>
    </div>

    <div class="panel-box">
      <h2>Servicios más pedidos</h2>
      @for (b of topServicios(); track b.etiqueta) {
        <div class="barra-fila"><span>{{ b.etiqueta }}</span><div class="barra"><i [style.width.%]="b.porcentaje"></i></div><b>{{ b.valor }}</b></div>
      } @empty { <p class="mini">Sin datos este mes.</p> }
    </div>
  `
})
export class ReportesViewComponent {
  private readonly citas = inject(CitasService);
  private readonly profesionales = inject(ProfesionalesService);
  protected readonly soles = soles;
  protected readonly leerValor = leerValorEvento;

  protected readonly meses = ultimosMeses(3);
  protected readonly mes = signal(this.meses[0].valor);

  private readonly delMes = computed(() => this.citas.lista().filter((c) => c.fecha.startsWith(this.mes())));
  protected readonly atendidas = computed(() => this.delMes().filter((c) => c.estado === 'atendida'));
  protected readonly ingresos = computed(() => this.atendidas().reduce((t, c) => t + (c.pago?.monto ?? 0), 0));
  protected readonly ticket = computed(() =>
    Math.round(this.ingresos() / Math.max(1, this.atendidas().filter((c) => c.pago).length)));
  protected readonly cancelacion = computed(() => {
    const total = this.delMes().length;
    return total ? Math.round((this.delMes().filter((c) => c.estado === 'cancelada').length / total) * 100) : 0;
  });

  protected readonly porCategoria = computed(() =>
    agruparIngresos(this.atendidas(), (c) => c.categoria || 'Sin categoría'));

  protected readonly porProfesional = computed(() => {
    const conteo = new Map<string, number>();
    for (const c of this.atendidas()) {
      conteo.set(c.profesionalId, (conteo.get(c.profesionalId) ?? 0) + 1);
    }
    const lista = this.profesionales.lista()
      .map((p) => ({ etiqueta: p.nombre, foto: p.foto, valor: conteo.get(p.id) ?? 0 }))
      .sort((a, b) => b.valor - a.valor);
    const barras = normalizarBarras(lista);
    return barras.map((b, i) => ({ ...b, foto: lista[i].foto }));
  });

  protected readonly topServicios = computed(() =>
    agruparConteo(this.atendidas(), (c) => c.servicio, 5));
}
