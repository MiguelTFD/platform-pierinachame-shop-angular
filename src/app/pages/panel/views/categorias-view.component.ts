import { Component, computed, inject, signal } from '@angular/core';
import { CategoriasService } from '../../../core/categorias.service';
import { soles } from '../../../core/formato';
import { Profesional, Servicio } from '../../../core/models';
import { ProductosService } from '../../../core/productos.service';
import { ProfesionalesService } from '../../../core/profesionales.service';
import { ServiciosService } from '../../../core/servicios.service';
import { leerValorEvento } from '../../../core/validadores';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { ServicioDrawerComponent } from '../servicio-drawer/servicio-drawer.component';

/**
 * Categorías: cada tarjeta muestra quién la atiende y sus servicios con detalle.
 */
@Component({
  standalone: true,
  selector: 'app-categorias-view',
  imports: [AvatarComponent, ServicioDrawerComponent],
  template: `
    <form class="bar" (submit)="agregar($event, nueva)">
      <div class="filtros">
        <input class="campo" #nueva placeholder="Nueva categoría (ej. Depilación)" maxlength="40" aria-label="Nombre de la nueva categoría">
        <button class="btn-sm" type="submit"><i class="fa-solid fa-plus"></i> Agregar categoría</button>
      </div>
      @if (mensaje()) { <p class="form-aviso">{{ mensaje() }}</p> }
    </form>

    <div class="cat-lista">
      @for (c of categorias.lista(); track c) {
        @let srvs = serviciosPorCat().get(c) ?? [];
        @let pros = profesPorCat().get(c) ?? [];
        @let prods = productosPorCat().get(c) ?? 0;
        <article class="cat-card" [class.abierta]="abierta() === c">
          <div class="cat-head">
            @if (editando() === c) {
              <form class="filtros" (submit)="guardarNombre($event, c, nombre)">
                <input class="campo" #nombre [value]="c" maxlength="40" aria-label="Nuevo nombre">
                <button class="btn-sm" type="submit">Guardar</button>
                <button class="btn-sm btn-ghost" type="button" (click)="editando.set('')">Cancelar</button>
              </form>
            } @else {
              <button type="button" class="cat-titulo" (click)="alternarAbierta(c)" [attr.aria-expanded]="abierta() === c">
                <h3>{{ c }}</h3>
                <span class="mini">{{ plural(srvs.length, 'servicio', 'servicios') }} ·
                  {{ plural(pros.length, 'profesional', 'profesionales') }}</span>
              </button>
              <div class="cat-avatares">
                @for (p of pros; track p.id) {
                  <app-avatar [nombre]="p.nombre" [foto]="p.foto" [tamano]="34" [attr.title]="p.nombre" />
                }
              </div>
              <div class="card-acc">
                <button class="icon-btn" type="button" [attr.aria-label]="'Renombrar ' + c" (click)="editando.set(c)"><i class="fa-solid fa-pen"></i></button>
                <button class="icon-btn" type="button" [attr.aria-label]="'Eliminar ' + c" title="Eliminar categoría" (click)="eliminar(c)">
                  <i class="fa-regular fa-trash-can"></i>
                </button>
                <button class="icon-btn" type="button" [attr.aria-label]="(abierta() === c ? 'Cerrar ' : 'Ver detalle de ') + c" (click)="alternarAbierta(c)">
                  <i class="fa-solid" [class.fa-chevron-down]="abierta() !== c" [class.fa-chevron-up]="abierta() === c"></i>
                </button>
              </div>
            }
          </div>

          @if (borrando() === c) {
            <div class="cat-borrar">
              <p><b>"{{ c }}" tiene {{ resumenAsociados(srvs.length, prods) }}.</b> ¿Qué hacemos con ellos?</p>
              <div class="filtros">
                <select class="campo" (change)="destino.set(leerValor($event))" aria-label="Mover a la categoría">
                  <option value="">Elige a qué categoría moverlos</option>
                  @for (otra of categorias.lista(); track otra) {
                    @if (otra !== c) { <option [value]="otra">{{ otra }}</option> }
                  }
                </select>
                <button class="btn-sm" type="button" [disabled]="!destino()" (click)="confirmarBorrado(c, destino())">
                  Mover y eliminar categoría
                </button>
              </div>
              <div class="filtros">
                <button class="btn-sm btn-peligro" type="button" (click)="confirmarBorrado(c, '')">Borrar todo</button>
                <button class="btn-sm btn-ghost" type="button" (click)="borrando.set('')">Cancelar</button>
              </div>
            </div>
          }

          @if (abierta() === c) {
            <div class="cat-detalle">
              <h4>¿Quién la atiende?</h4>
              <div class="cat-grid">
                @for (p of profesionales.lista(); track p.id) {
                  @let marcada = p.categorias.includes(c);
                  <label class="cat-op" [class.on]="marcada">
                    <input type="checkbox" [checked]="marcada" (change)="alternarProfesional(p, c)">
                    <span class="cat-caja" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
                    <span class="cat-txt fila-avatar"><app-avatar [nombre]="p.nombre" [foto]="p.foto" [tamano]="26" />{{ p.nombre }}</span>
                    <span class="cat-si" aria-hidden="true">{{ marcada ? 'Sí' : 'No' }}</span>
                  </label>
                }
              </div>

              <div class="cat-sub">
                <h4>Servicios</h4>
                <button class="btn-sm btn-ghost" type="button" (click)="abrirServicio(null, c)"><i class="fa-solid fa-plus"></i> Agregar servicio</button>
              </div>
              @for (s of srvs; track s.id) {
                <div class="cat-servicio">
                  <div>
                    <b>{{ s.nombre }}</b>
                    <span class="mini">{{ s.dur }} min · {{ soles(s.precio) }}{{ s.desc ? ' · ' + s.desc : '' }}</span>
                  </div>
                  <span class="tag" [class.on]="s.activo" [class.off]="!s.activo">{{ s.activo ? 'Activo' : 'Inactivo' }}</span>
                  <button class="icon-btn" type="button" [attr.aria-label]="'Editar ' + s.nombre" (click)="abrirServicio(s, c)"><i class="fa-solid fa-pen"></i></button>
                </div>
              } @empty {
                <p class="mini">Esta categoría aún no tiene servicios. Agrégalos con el botón de arriba.</p>
              }
            </div>
          }
        </article>
      }
    </div>
    <p class="mini">Toca una categoría para ver sus servicios y marcar quién la atiende. Al renombrarla, se actualiza en todo el panel.</p>

    <app-servicio-drawer
      [abierto]="servicioAbierto()"
      [servicio]="servicio()"
      [codigo]="servicio()?.id ?? servicios.siguienteId()"
      [categoriaInicial]="categoriaServicio()"
      (guardar)="guardarServicio($event)"
      (cerrar)="servicioAbierto.set(false)" />
  `
})
export class CategoriasViewComponent {
  protected readonly categorias = inject(CategoriasService);
  protected readonly servicios = inject(ServiciosService);
  protected readonly profesionales = inject(ProfesionalesService);
  private readonly productos = inject(ProductosService);
  protected readonly soles = soles;
  protected readonly leerValor = leerValorEvento;

  protected readonly editando = signal('');
  protected readonly abierta = signal('');
  protected readonly mensaje = signal('');
  protected readonly borrando = signal('');
  protected readonly destino = signal('');

  protected readonly servicioAbierto = signal(false);
  protected readonly servicio = signal<Servicio | null>(null);
  protected readonly categoriaServicio = signal('');

  protected readonly serviciosPorCat = computed(() => {
    const mapa = new Map<string, Servicio[]>();
    for (const s of this.servicios.lista()) {
      const lista = mapa.get(s.cat) ?? [];
      lista.push(s);
      mapa.set(s.cat, lista);
    }
    return mapa;
  });

  protected readonly profesPorCat = computed(() => {
    const mapa = new Map<string, Profesional[]>();
    for (const p of this.profesionales.lista()) {
      for (const c of p.categorias) {
        const lista = mapa.get(c) ?? [];
        lista.push(p);
        mapa.set(c, lista);
      }
    }
    return mapa;
  });

  protected readonly productosPorCat = computed(() => {
    const mapa = new Map<string, number>();
    for (const p of this.productos.lista()) {
      mapa.set(p.categoria, (mapa.get(p.categoria) ?? 0) + 1);
    }
    return mapa;
  });

  protected plural(n: number, uno: string, varios: string): string {
    return `${n} ${n === 1 ? uno : varios}`;
  }

  protected resumenAsociados(numServicios: number, numProductos: number): string {
    const partes: string[] = [];
    if (numServicios) partes.push(this.plural(numServicios, 'servicio', 'servicios'));
    if (numProductos) partes.push(this.plural(numProductos, 'producto', 'productos'));
    return partes.join(' y ');
  }

  protected alternarAbierta(c: string): void {
    this.abierta.update((a) => (a === c ? '' : c));
  }

  protected alternarProfesional(p: Profesional, c: string): void {
    const categorias = p.categorias.includes(c) ? p.categorias.filter((x) => x !== c) : [...p.categorias, c];
    this.profesionales.actualizar(p.id, { categorias });
  }

  protected agregar(e: Event, input: HTMLInputElement): void {
    e.preventDefault();
    const ok = this.categorias.agregar(input.value);
    this.mensaje.set(ok ? '' : 'Escribe un nombre que no exista todavía.');
    if (ok) {
      this.abierta.set(input.value.trim());
      input.value = '';
    }
  }

  protected guardarNombre(e: Event, antes: string, input: HTMLInputElement): void {
    e.preventDefault();
    if (this.categorias.renombrar(antes, input.value)) {
      if (this.abierta() === antes) this.abierta.set(input.value.trim());
      this.editando.set('');
      this.mensaje.set('');
    } else {
      this.mensaje.set('Ese nombre está vacío o ya existe.');
    }
  }

  protected eliminar(c: string): void {
    const srvs = this.serviciosPorCat().get(c)?.length ?? 0;
    const prods = this.productosPorCat().get(c) ?? 0;
    if (srvs || prods) {
      this.borrando.set(c);
      this.destino.set('');
      return;
    }
    if (window.confirm(`¿Eliminar la categoría "${c}"?`)) this.categorias.eliminar(c);
  }

  protected confirmarBorrado(c: string, moverA: string): void {
    const srvs = this.serviciosPorCat().get(c)?.length ?? 0;
    if (!moverA && !window.confirm(`Se borrarán "${c}" y sus ${srvs} servicios. ¿Continuar?`)) return;
    this.categorias.eliminar(c, moverA);
    if (moverA) this.abierta.set(moverA);
    else if (this.abierta() === c) this.abierta.set('');
    this.borrando.set('');
  }

  protected abrirServicio(s: Servicio | null, c: string): void {
    this.servicio.set(s);
    this.categoriaServicio.set(c);
    this.servicioAbierto.set(true);
  }

  protected guardarServicio(datos: Omit<Servicio, 'id'>): void {
    const s = this.servicio();
    if (s) this.servicios.actualizar(s.id, datos);
    else this.servicios.agregar({ id: this.servicios.siguienteId(), ...datos });
    this.servicioAbierto.set(false);
  }
}
