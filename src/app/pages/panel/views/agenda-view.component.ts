import { Component, HostListener, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../../core/auth.service';
import { CitasService } from '../../../core/citas.service';
import {
  HORA_APERTURA, HORA_CIERRE, deMinutos, estaAbierto, fechaLarga, horaActual, horaAMPM, hoyISO, minutos, sumarDias
} from '../../../core/fechas';
import { Cita, Profesional } from '../../../core/models';
import { ProfesionalesService } from '../../../core/profesionales.service';
import { AvatarComponent } from '../../../shared/avatar/avatar.component';
import { CitaDrawerComponent } from '../drawers/cita-drawer.component';

/** Una fila del pop-up: una cita reservada o un horario libre */
interface Bloque {
  tipo: 'cita' | 'libre';
  ini: string;          // HH:MM
  fin: string;          // HH:MM
  cita?: Cita;
}

/** Lo que muestra cada tarjeta */
interface Ficha {
  id: string;
  nombre: string;
  cargo: string;
  foto: string;
  categorias: string[];
  admin: boolean;
  citas: Cita[];
  bloques: Bloque[];
  libres: number;
  siguiente?: Cita;
  estado: { txt: string; cls: 'ok' | 'busy' | 'off' | 'gold' };
}

type FiltroModal = 'todos' | 'cita' | 'libre';

const ESTADOS: Record<string, string> = {
  pendiente: 'Pendiente', confirmada: 'Confirmada', atendida: 'Atendida', cancelada: 'Cancelada'
};

/**
 * Horarios y agenda: una tarjeta por especialista con sus citas del día
 * y el botón "Ver horarios", que abre un pop-up con cada horario
 * (especialidad, rango de horario y clienta).
 * Pierina aparece como dueña y administradora: no atiende, su tarjeta solo tiene "Ver citas".
 */
@Component({
  standalone: true,
  selector: 'app-agenda-view',
  imports: [AvatarComponent, CitaDrawerComponent],
  template: `
    <!-- Barra de fecha -->
    <div class="bar">
      <div class="dia-nav">
        <button class="icon-btn" type="button" aria-label="Día anterior" (click)="mover(-1)"><i class="fa-solid fa-chevron-left"></i></button>
        <input class="campo" type="date" [value]="fecha()" (change)="elegir($event)" aria-label="Fecha">
        <button class="icon-btn" type="button" aria-label="Día siguiente" (click)="mover(1)"><i class="fa-solid fa-chevron-right"></i></button>
        <button class="btn-sm btn-ghost" type="button" (click)="fecha.set(hoy)">Hoy</button>
      </div>
      <button class="btn-sm" type="button" (click)="nuevaCita()"><i class="fa-solid fa-plus"></i> Nueva cita</button>
    </div>

    <!-- Encabezado del día -->
    <div class="ha-head">
      <div>
        <p class="ha-eyebrow">{{ fecha() === hoy ? 'Hoy' : 'Agenda del día' }}</p>
        <h2 class="ha-title">{{ titulo() }}</h2>
      </div>
      <dl class="ha-stats">
        <div><dt>Especialistas</dt><dd>{{ especialistas().length }}</dd></div>
        <div><dt>Citas</dt><dd>{{ totalCitas() }}</dd></div>
        <div><dt>Horarios libres</dt><dd>{{ totalLibres() }}</dd></div>
      </dl>
    </div>

    <!-- Filtros por categoría -->
    <div class="ha-filtros" role="tablist" aria-label="Filtrar por especialidad">
      @for (c of categorias(); track c) {
        <button type="button" role="tab" class="chip-filtro" [class.on]="filtro() === c"
                [attr.aria-selected]="filtro() === c" (click)="filtro.set(c)">{{ c }}</button>
      }
    </div>

    @if (!abiertoElDia()) {
      <p class="ha-aviso"><i class="fa-solid fa-store-slash"></i> El estudio no atiende este día.</p>
    }

    <!-- Tarjetas -->
    <div class="ha-grid">
      @for (f of visibles(); track f.id; let i = $index) {
        <article class="ha-card" [class.ha-card--admin]="f.admin" [style.animation-delay.ms]="i * 60">
          <div class="ha-card__top">
            <app-avatar [nombre]="f.nombre" [foto]="f.foto" [tamano]="58" />
            <div class="ha-card__who">
              <h3>{{ f.nombre }}</h3>
              <p>{{ f.cargo }}</p>
              <span class="ha-pill" [class]="'ha-pill ha-pill--' + f.estado.cls">{{ f.estado.txt }}</span>
            </div>
          </div>

          @if (f.admin) {
            <div class="ha-card__empty">
              <i class="fa-solid fa-shield-halved"></i>
              <p>Gestiona el estudio y a su equipo.<br>No tiene citas asignadas.</p>
            </div>
            <button class="btn-sm ha-btn" type="button" (click)="ver(f)"><i class="fa-regular fa-clock"></i> Ver citas</button>
          } @else {
            <div>
              <p class="ha-label">Citas del día</p>
              @if (f.citas.length) {
                <ul class="ha-appts">
                  @for (c of f.citas.slice(0, 3); track c.id) {
                    <li class="ha-appt" [class.is-next]="c === f.siguiente">
                      <span class="ha-appt__time">{{ horaAMPM(c.hora) }}</span>
                      <div class="ha-appt__info"><b>{{ c.nombre }}</b><span>{{ c.servicio }}</span></div>
                      @if (c === f.siguiente) { <em>Siguiente</em> }
                    </li>
                  }
                </ul>
                @if (f.citas.length > 3) {
                  <p class="ha-more">y {{ f.citas.length - 3 }} {{ f.citas.length - 3 === 1 ? 'cita' : 'citas' }} más</p>
                }
              } @else {
                <p class="ha-none">No tiene citas reservadas este día.</p>
              }
            </div>
            <div class="ha-nums">
              <div><b>{{ f.citas.length }}</b><span>{{ f.citas.length === 1 ? 'Cita reservada' : 'Citas reservadas' }}</span></div>
              <div><b>{{ f.libres }}</b><span>{{ f.libres === 1 ? 'Horario libre' : 'Horarios libres' }}</span></div>
            </div>
            <button class="btn-sm ha-btn" type="button" (click)="ver(f)"><i class="fa-regular fa-eye"></i> Ver horarios</button>
          }
        </article>
      } @empty {
        <p class="ha-none">No hay especialistas para esta especialidad.</p>
      }
    </div>

    <!-- Pop-up: Ver horarios -->
    @if (ficha(); as f) {
      <div class="ha-modal">
        <div class="ha-modal__bg" (click)="cerrar()"></div>
        <div class="ha-modal__box" role="dialog" aria-modal="true" aria-labelledby="ha-modal-title">
          <header class="ha-modal__head">
            <app-avatar [nombre]="f.nombre" [foto]="f.foto" [tamano]="62" />
            <div>
              <p class="ha-eyebrow">{{ titulo() }}</p>
              <h3 id="ha-modal-title">{{ f.nombre }}</h3>
              <p class="ha-modal__sub">{{ f.cargo }}</p>
            </div>
            <button class="icon-btn ha-modal__x" type="button" aria-label="Cerrar" (click)="cerrar()"><i class="fa-solid fa-xmark"></i></button>
          </header>

          <div class="ha-modal__pills">
            <span [class]="'ha-pill ha-pill--' + f.estado.cls">{{ f.estado.txt }}</span>
            <span class="ha-pill ha-pill--busy">{{ f.citas.length }} {{ f.citas.length === 1 ? 'cita reservada' : 'citas reservadas' }}</span>
            @if (!f.admin) {
              <span class="ha-pill ha-pill--ok">{{ f.libres }} {{ f.libres === 1 ? 'horario libre' : 'horarios libres' }}</span>
            }
          </div>

          @if (!f.admin) {
            <div class="ha-seg" role="tablist" aria-label="Filtrar horarios">
              @for (op of opciones; track op.id) {
                <button type="button" role="tab" [class.on]="filtroModal() === op.id"
                        [attr.aria-selected]="filtroModal() === op.id" (click)="filtroModal.set(op.id)">{{ op.txt }}</button>
              }
            </div>
          }

          <div class="ha-table">
            <table>
              <thead>
                <tr><th>Especialidad</th><th>Rango de horario</th><th>Clienta</th><th class="ha-r">Estado</th></tr>
              </thead>
              <tbody>
                @for (b of filas(); track b.ini) {
                  <tr [class]="'is-' + b.tipo" (click)="b.cita && editar(b.cita)">
                    <td>
                      <div class="ha-svc"><span class="ha-svc__mark"></span>
                        <div>{{ b.cita ? b.cita.servicio : 'Sin cita' }}<small>{{ b.cita ? b.cita.categoria : f.categorias.join(' · ') }}</small></div>
                      </div>
                    </td>
                    <td><div class="ha-range">{{ rango(b.ini, b.fin) }}<small>Duración: {{ duracion(b.ini, b.fin) }}</small></div></td>
                    <td>
                      @if (b.cita) {
                        <div class="ha-client"><app-avatar [nombre]="b.cita.nombre" [tamano]="30" />{{ b.cita.nombre }}</div>
                      } @else {
                        <span class="ha-free">Libre para reservar</span>
                      }
                    </td>
                    <td class="ha-r">
                      @if (b.cita) {
                        <span [class]="'tag estado-' + b.cita.estado">{{ estados[b.cita.estado] }}</span>
                      } @else {
                        <span class="ha-pill ha-pill--ok">Libre</span>
                      }
                    </td>
                  </tr>
                } @empty {
                  <tr class="ha-empty-row"><td colspan="4">
                    {{ f.admin ? f.nombre.split(' ')[0] + ' no tiene citas asignadas para este día.' : 'No hay horarios en esta vista.' }}
                  </td></tr>
                }
              </tbody>
            </table>
          </div>

          <footer class="ha-modal__foot">
            <p>{{ f.admin ? 'Si le asignas una cita, aparecerá aquí.' : 'Toca una cita para editarla o cambiar su estado.' }}</p>
            <div>
              <button class="btn-sm btn-ghost" type="button" (click)="cerrar()">Cerrar</button>
              <button class="btn-sm" type="button" (click)="nuevaCita()"><i class="fa-solid fa-plus"></i> Agendar cita</button>
            </div>
          </footer>
        </div>
      </div>
    }

    <app-cita-drawer [abierto]="abierto()" [cita]="seleccionada()" [fechaInicial]="fecha()" (cerrar)="abierto.set(false)" />
  `
})
export class AgendaViewComponent {
  private readonly auth = inject(AuthService);
  private readonly profesionales = inject(ProfesionalesService);
  private readonly citas = inject(CitasService);

  protected readonly hoy = hoyISO();
  protected readonly horaAMPM = horaAMPM;
  protected readonly estados = ESTADOS;
  protected readonly opciones: { id: FiltroModal; txt: string }[] = [
    { id: 'todos', txt: 'Todos' }, { id: 'cita', txt: 'Citas' }, { id: 'libre', txt: 'Libres' }
  ];

  protected readonly fecha = signal(this.hoy);
  protected readonly filtro = signal('Todas');
  protected readonly filtroModal = signal<FiltroModal>('todos');
  protected readonly abiertaId = signal<string | null>(null);
  protected readonly abierto = signal(false);
  protected readonly seleccionada = signal<Cita | null>(null);

  protected readonly abiertoElDia = computed(() => estaAbierto(this.fecha()));

  protected readonly titulo = computed(() => {
    const t = fechaLarga(this.fecha());
    return t.charAt(0).toUpperCase() + t.slice(1);
  });

  private readonly delDia = computed(() =>
    this.citas.lista()
      .filter((c) => c.fecha === this.fecha() && c.estado !== 'cancelada')
      .sort((a, b) => minutos(a.hora) - minutos(b.hora)));

  /** Las trabajadoras activas con sus citas y horarios libres del día */
  protected readonly especialistas = computed<Ficha[]>(() =>
    this.profesionales.activas().map((p) => this.armarFicha(p)));

  /** Pierina (dueña y administradora): siempre primero y sin servicios */
  private readonly fichaAdmin = computed<Ficha>(() => ({
    id: 'admin', nombre: this.auth.nombre() || 'Pierina Chame', cargo: 'Dueña · Administradora', foto: '',
    categorias: [], admin: true, citas: [], bloques: [], libres: 0,
    estado: { txt: 'Administradora', cls: 'gold' }
  }));

  protected readonly categorias = computed(() =>
    ['Todas', ...new Set(this.profesionales.activas().flatMap((p) => p.categorias))]);

  protected readonly visibles = computed(() => {
    const f = this.filtro();
    const lista = this.especialistas().filter((e) => f === 'Todas' || e.categorias.includes(f));
    return f === 'Todas' ? [this.fichaAdmin(), ...lista] : lista;
  });

  protected readonly totalCitas = computed(() => this.especialistas().reduce((s, e) => s + e.citas.length, 0));
  protected readonly totalLibres = computed(() => this.especialistas().reduce((s, e) => s + e.libres, 0));

  protected readonly ficha = computed(() => {
    const id = this.abiertaId();
    if (!id) return null;
    return id === 'admin' ? this.fichaAdmin() : this.especialistas().find((e) => e.id === id) ?? null;
  });

  protected readonly filas = computed(() => {
    const f = this.ficha();
    const op = this.filtroModal();
    return f ? f.bloques.filter((b) => op === 'todos' || b.tipo === op) : [];
  });

  private armarFicha(p: Profesional): Ficha {
    const citas = this.delDia().filter((c) => c.profesionalId === p.id);
    const bloques = this.abiertoElDia() ? this.armarBloques(citas) : [];
    const esHoy = this.fecha() === this.hoy;
    const ahora = minutos(horaActual());
    const enCurso = esHoy && citas.some((c) => minutos(c.hora) <= ahora && ahora < minutos(c.hora) + c.duracion);
    const siguiente = citas.find((c) => !esHoy || minutos(c.hora) + c.duracion > ahora);

    let estado: Ficha['estado'] = { txt: 'Disponible', cls: 'ok' };
    if (!this.abiertoElDia()) estado = { txt: 'Estudio cerrado', cls: 'off' };
    else if (enCurso) estado = { txt: 'En cita', cls: 'busy' };
    else if (esHoy && ahora >= minutos(HORA_CIERRE)) estado = { txt: 'Jornada cerrada', cls: 'off' };

    return {
      id: p.id, nombre: p.nombre, cargo: p.especialidad, foto: p.foto, categorias: p.categorias, admin: false,
      citas, bloques, libres: bloques.filter((b) => b.tipo === 'libre').length, siguiente, estado
    };
  }

  /** Une las citas del día con los huecos libres entre la apertura y el cierre */
  private armarBloques(citas: Cita[]): Bloque[] {
    const bloques: Bloque[] = [];
    let cursor = minutos(HORA_APERTURA);
    const cierre = minutos(HORA_CIERRE);
    for (const c of citas) {
      const ini = minutos(c.hora);
      if (ini - cursor >= 30) bloques.push({ tipo: 'libre', ini: deMinutos(cursor), fin: c.hora });
      bloques.push({ tipo: 'cita', ini: c.hora, fin: deMinutos(ini + c.duracion), cita: c });
      cursor = Math.max(cursor, ini + c.duracion);
    }
    if (cierre - cursor >= 30) bloques.push({ tipo: 'libre', ini: deMinutos(cursor), fin: HORA_CIERRE });
    return bloques;
  }

  /** '09:00' y '10:30' → '9:00 – 10:30 a. m.' */
  protected rango(ini: string, fin: string): string {
    const a = horaAMPM(ini), b = horaAMPM(fin);
    const mismo = (minutos(ini) < 720) === (minutos(fin) < 720);
    return mismo ? `${a.replace(/ [ap]\. m\.$/, '')} – ${b}` : `${a} – ${b}`;
  }

  protected duracion(ini: string, fin: string): string {
    const d = minutos(fin) - minutos(ini);
    const h = Math.floor(d / 60), m = d % 60;
    return h && m ? `${h} h ${m} min` : h ? `${h} h` : `${m} min`;
  }

  protected mover(dias: number): void {
    this.fecha.update((f) => sumarDias(f, dias));
  }

  protected elegir(e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    if (v) this.fecha.set(v);
  }

  protected ver(f: Ficha): void {
    this.filtroModal.set('todos');
    this.abiertaId.set(f.id);
    if (typeof document !== 'undefined') document.body.style.overflow = 'hidden';
  }

  @HostListener('window:keydown.escape')
  protected cerrar(): void {
    this.abiertaId.set(null);
    if (typeof document !== 'undefined') document.body.style.overflow = '';
  }

  protected editar(c: Cita): void {
    this.cerrar();
    this.seleccionada.set(c);
    this.abierto.set(true);
  }

  protected nuevaCita(): void {
    this.cerrar();
    this.seleccionada.set(null);
    this.abierto.set(true);
  }
}
