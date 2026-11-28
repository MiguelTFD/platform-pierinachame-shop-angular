import { Component, computed, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { Router } from '@angular/router';
import { CitasService } from '../../../../core/citas.service';
import {
  HORARIOS, HORA_CIERRE, deISO, fechaLarga, horaActual, horaAMPM, hoyISO, minutos, nombreDia, proximosDiasAbiertos
} from '../../../../core/fechas';
import { Profesional } from '../../../../core/models';
import { ProfesionalesService } from '../../../../core/profesionales.service';
import { ServiciosService } from '../../../../core/servicios.service';
import { HORARIO, MAPS_URL } from '../../../../data/sitio.data';
import { RevealDirective } from '../../../../shared/reveal.directive';

type EstadoAsiento = 'libre' | 'ocupado' | 'pasado';
type Turno = 'Mañana' | 'Tarde' | 'Noche';

interface Asiento {
  hora: string;
  texto: string;
  estado: EstadoAsiento;
}

interface Franja {
  nombre: Turno;
  icono: string;
  asientos: Asiento[];
  libres: number;
}

const ASESORIA = 'Aún no lo sé · quiero asesoría';
const DIAS_POR_PAGINA = 5;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

function validarCelular(c: AbstractControl): ValidationErrors | null {
  const num = String(c.value ?? '');
  if (num.length !== 9) return null;
  if (!num.startsWith('9')) return { celular: 'El celular debe empezar con 9.' };
  const falso = /^(\d)\1+$/.test(num) || ['123456789', '987654321', '912345678', '998877665'].includes(num);
  return falso ? { celular: 'Ingresa un número de celular real.' } : null;
}

@Component({
  standalone: true,
  selector: 'app-booking',
  imports: [ReactiveFormsModule, RevealDirective],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.css'
})
export class BookingComponent {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly citas = inject(CitasService);
  private readonly profesionales = inject(ProfesionalesService);
  private readonly serviciosSrv = inject(ServiciosService);
  private readonly router = inject(Router);

  protected readonly mapsUrl = MAPS_URL;
  protected readonly horario = HORARIO;
  protected readonly asesoria = ASESORIA;
  protected readonly dias = proximosDiasAbiertos(15);
  protected readonly totalPaginas = Math.ceil(this.dias.length / DIAS_POR_PAGINA);

  protected readonly modo = signal<'Cita para un servicio' | 'Solicitar evaluación'>('Cita para un servicio');
  protected readonly servicio = signal(ASESORIA);
  protected readonly dia = signal(this.dias[0]);
  protected readonly hora = signal('');
  protected readonly turno = signal<Turno>('Mañana');
  protected readonly pagina = signal(0);
  protected readonly enviado = signal(false);
  protected readonly errorReserva = signal('');

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, Validators.pattern(/^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]+$/)]],
    celular: ['', [Validators.required, Validators.pattern(/^[0-9]{9}$/), validarCelular]]
  });

  protected readonly grupos = computed(() => {
    const mapa = new Map<string, string[]>();
    this.serviciosSrv.activos().forEach((s) => mapa.set(s.cat, [...(mapa.get(s.cat) ?? []), s.nombre]));
    return [...mapa.entries()].map(([categoria, servicios]) => ({ categoria, servicios }));
  });

  private readonly servicioElegido = computed(() => this.serviciosSrv.porNombre(this.servicio()));
  protected readonly duracion = computed(() => this.servicioElegido()?.dur ?? 60);

  protected readonly candidatas = computed<Profesional[]>(() =>
    this.profesionales.deCategoria(this.servicioElegido()?.cat ?? ''));

  protected readonly diasVisibles = computed(() =>
    this.dias.slice(this.pagina() * DIAS_POR_PAGINA, (this.pagina() + 1) * DIAS_POR_PAGINA));

  protected readonly mesVisible = computed(() => {
    const visibles = this.diasVisibles();
    const primero = deISO(visibles[0]);
    const ultimo = deISO(visibles[visibles.length - 1]);
    const anio = ultimo.getFullYear();
    return primero.getMonth() === ultimo.getMonth()
      ? `${MESES[primero.getMonth()]} ${anio}`
      : `${MESES[primero.getMonth()].slice(0, 3)} – ${MESES[ultimo.getMonth()].slice(0, 3)} ${anio}`;
  });

  protected readonly franjas = computed<Franja[]>(() => {
    const dia = this.dia();
    const dur = this.duracion();
    const ahora = dia === hoyISO() ? horaActual() : '';
    const candidatas = this.candidatas();
    this.citas.lista();

    const asientos: Asiento[] = HORARIOS.map((hora) => {
      let estado: EstadoAsiento = 'libre';
      if (ahora && hora <= ahora) estado = 'pasado';
      else if (minutos(hora) + dur > minutos(HORA_CIERRE) || !this.citas.hayLibre(candidatas, dia, hora, dur)) estado = 'ocupado';
      const [h, m] = hora.split(':').map(Number);
      return { hora, texto: `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')}`, estado };
    });

    const crear = (nombre: Turno, icono: string, lista: Asiento[]): Franja =>
      ({ nombre, icono, asientos: lista, libres: lista.filter((a) => a.estado === 'libre').length });

    return [
      crear('Mañana', 'fa-regular fa-sun', asientos.filter((a) => a.hora < '12:00')),
      crear('Tarde', 'fa-solid fa-cloud-sun', asientos.filter((a) => a.hora >= '12:00' && a.hora < '18:00')),
      crear('Noche', 'fa-regular fa-moon', asientos.filter((a) => a.hora >= '18:00'))
    ];
  });

  protected readonly franjaActual = computed(() => this.franjas().find((f) => f.nombre === this.turno()));

  protected readonly hayLibres = computed(() => this.franjas().some((f) => f.libres > 0));

  protected readonly resumen = computed(() => {
    if (!this.hora()) return '';
    return `${this.servicio() === ASESORIA ? 'Asesoría' : this.servicio()} · ${fechaLarga(this.dia())} · ${horaAMPM(this.hora())}`;
  });

  protected nombreDia = nombreDia;
  protected numeroDia(iso: string): number {
    return deISO(iso).getDate();
  }

  constructor() {
    this.ajustarTurno();
  }

  protected elegirServicio(e: Event): void {
    this.servicio.set((e.target as HTMLSelectElement).value);
    this.revisarHora();
    this.ajustarTurno();
  }

  protected elegirDia(iso: string): void {
    this.dia.set(iso);
    this.revisarHora();
    this.ajustarTurno();
  }

  protected moverPagina(dir: number): void {
    this.pagina.update((p) => Math.min(this.totalPaginas - 1, Math.max(0, p + dir)));
  }

  protected elegirHora(a: Asiento): void {
    if (a.estado === 'libre') this.hora.set(a.hora);
  }

  private ajustarTurno(): void {
    const actual = this.franjas().find((f) => f.nombre === this.turno());
    if (actual && actual.libres > 0) return;
    const conLibres = this.franjas().find((f) => f.libres > 0);
    if (conLibres) this.turno.set(conLibres.nombre);
  }

  private revisarHora(): void {
    const h = this.hora();
    const sigueLibre = this.franjas().some((f) => f.asientos.some((a) => a.hora === h && a.estado === 'libre'));
    if (!sigueLibre) this.hora.set('');
  }

  protected limpiarNombre(e: Event): void {
    const input = e.target as HTMLInputElement;
    const limpio = input.value.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ\s]/g, '');
    if (limpio !== input.value) this.form.controls.nombre.setValue(limpio);
  }

  protected limpiarCelular(e: Event): void {
    const input = e.target as HTMLInputElement;
    const limpio = input.value.replace(/[^0-9]/g, '').slice(0, 9);
    if (limpio !== input.value) this.form.controls.celular.setValue(limpio);
  }

  protected error(campo: 'nombre' | 'celular'): string {
    const c = this.form.controls[campo];
    if (!c.errors || !(c.touched || this.enviado())) return '';
    if (c.errors['required']) return campo === 'nombre' ? 'Escribe tu nombre.' : 'Escribe tu WhatsApp.';
    if (c.errors['pattern']) return campo === 'nombre' ? 'Solo se permiten letras.' : 'Debe tener exactamente 9 números.';
    return c.errors['celular'] ?? '';
  }

  protected enviar(): void {
    this.enviado.set(true);
    this.errorReserva.set('');
    if (this.form.invalid || !this.hora()) {
      this.form.markAllAsTouched();
      return;
    }

    const dur = this.duracion();
    const prof = this.citas.asignarJusta(this.candidatas(), this.dia(), this.hora(), dur);
    if (!prof) {
      this.errorReserva.set('Ese horario acaba de ocuparse. Elige otro, por favor.');
      this.hora.set('');
      return;
    }

    const v = this.form.getRawValue();
    const s = this.servicioElegido();
    const cita = this.citas.crear({
      modo: this.modo(),
      nombre: v.nombre.trim(),
      celular: v.celular,
      servicio: this.servicio(),
      categoria: s?.cat ?? '',
      profesionalId: prof.id,
      fecha: this.dia(),
      hora: this.hora(),
      duracion: dur,
      precio: s?.precio ?? 0,
      estado: 'pendiente',
      pago: null,
      origen: 'web'
    });
    this.citas.recordarUltima(cita.id);
    this.router.navigateByUrl('/confirmacion');
  }
}
