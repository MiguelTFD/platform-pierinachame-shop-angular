import { Component, computed, effect, inject, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { CitasService } from '../../../../core/citas.service';
import {
  HORARIOS, MINUTO_CIERRE, deISO, fechaLarga, hora12SinSufijo, horaAMPM, horaActual, hoyISO, minutos,
  nombreDia, nombreMes, proximosDiasAbiertos,
} from '../../../../core/fechas';
import { ModoCita, Profesional, SERVICIO_ASESORIA } from '../../../../core/models';
import { ProfesionalesService } from '../../../../core/profesionales.service';
import { ServiciosService } from '../../../../core/servicios.service';
import {
  PATRON_CELULAR, PATRON_NOMBRE, leerValorEvento, noSoloEspacios, validarCelular,
} from '../../../../core/validadores';
import { DIRECCION, HORARIO, MAPS_URL } from '../../../../data/sitio.data';
import { RevealDirective } from '../../../../shared/reveal.directive';

type EstadoAsiento = 'libre' | 'ocupado' | 'pasado';

interface Asiento {
  hora: string;
  texto: string;
  estado: EstadoAsiento;
}

const DIAS_VISIBLES = 12;
const DURACION_ASESORIA_MIN = 60;

/**
 * Formulario de reserva con horario "tipo cine":
 * 1) día  2) horario (los ocupados salen bloqueados).
 * La clienta NO elige especialista: la cita se reparte sola y de forma justa
 * entre las trabajadoras de esa categoría que estén libres.
 */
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
  protected readonly direccion = DIRECCION;
  protected readonly horario = HORARIO;
  protected readonly asesoria = SERVICIO_ASESORIA;
  protected readonly dias = proximosDiasAbiertos(DIAS_VISIBLES);

  protected readonly modo = signal<ModoCita>('Cita para un servicio');
  protected readonly servicio = signal(SERVICIO_ASESORIA);
  protected readonly dia = signal(this.dias[0]);
  protected readonly hora = signal('');
  protected readonly enviado = signal(false);
  protected readonly errorReserva = signal('');

  protected readonly form = this.fb.group({
    nombre: ['', [Validators.required, noSoloEspacios, Validators.pattern(PATRON_NOMBRE)]],
    celular: ['', [Validators.required, Validators.pattern(PATRON_CELULAR), validarCelular]]
  });

  protected readonly grupos = computed(() => {
    const mapa = new Map<string, string[]>();
    this.serviciosSrv.activos().forEach((s) => mapa.set(s.cat, [...(mapa.get(s.cat) ?? []), s.nombre]));
    return [...mapa.entries()].map(([categoria, servicios]) => ({ categoria, servicios }));
  });

  private readonly servicioElegido = computed(() => this.serviciosSrv.porNombre(this.servicio()));
  protected readonly duracion = computed(() => this.servicioElegido()?.dur ?? DURACION_ASESORIA_MIN);

  protected readonly candidatas = computed<Profesional[]>(() =>
    this.profesionales.deCategoria(this.servicioElegido()?.cat ?? ''));

  protected readonly franjas = computed(() => {
    const dia = this.dia();
    const dur = this.duracion();
    const ahora = dia === hoyISO() ? horaActual() : '';
    const candidatas = this.candidatas();
    this.citas.lista();

    const asientos: Asiento[] = HORARIOS.map((hora) => {
      let estado: EstadoAsiento = 'libre';
      if (ahora && hora <= ahora) estado = 'pasado';
      else if (minutos(hora) + dur > MINUTO_CIERRE || !this.citas.hayLibre(candidatas, dia, hora, dur)) estado = 'ocupado';
      return { hora, texto: hora12SinSufijo(hora), estado };
    });

    return [
      { nombre: 'Mañana', asientos: asientos.filter((a) => a.hora < '12:00') },
      { nombre: 'Tarde', asientos: asientos.filter((a) => a.hora >= '12:00' && a.hora < '18:00') },
      { nombre: 'Noche', asientos: asientos.filter((a) => a.hora >= '18:00') }
    ];
  });

  protected readonly hayLibres = computed(() => this.franjas().some((f) => f.asientos.some((a) => a.estado === 'libre')));

  protected readonly resumen = computed(() => {
    if (!this.hora()) return '';
    const etiqueta = this.servicio() === SERVICIO_ASESORIA ? 'Asesoría' : this.servicio();
    return `${etiqueta} · ${fechaLarga(this.dia())} · ${horaAMPM(this.hora())}`;
  });

  protected readonly nombreDia = nombreDia;
  protected readonly nombreMes = nombreMes;

  constructor() {
    effect(() => {
      const h = this.hora();
      if (!h) return;
      const sigueLibre = this.franjas().some((f) => f.asientos.some((a) => a.hora === h && a.estado === 'libre'));
      if (!sigueLibre) this.hora.set('');
    });
  }

  protected numeroDia(iso: string): number {
    return deISO(iso).getDate();
  }

  protected elegirServicio(e: Event): void {
    this.servicio.set(leerValorEvento(e));
  }

  protected elegirDia(iso: string): void {
    this.dia.set(iso);
  }

  protected elegirHora(a: Asiento): void {
    if (a.estado === 'libre') this.hora.set(a.hora);
  }

  protected limpiarNombre(e: Event): void {
    const valor = leerValorEvento(e);
    const limpio = valor.replace(/[^A-Za-zÁÉÍÓÚáéíóúÑñ\s]/g, '');
    if (limpio !== valor) this.form.controls.nombre.setValue(limpio);
  }

  protected limpiarCelular(e: Event): void {
    const valor = leerValorEvento(e);
    const limpio = valor.replace(/[^0-9]/g, '').slice(0, 9);
    if (limpio !== valor) this.form.controls.celular.setValue(limpio);
  }

  protected error(campo: 'nombre' | 'celular'): string {
    const c = this.form.controls[campo];
    if (!c.errors || !(c.touched || this.enviado())) return '';
    if (c.errors['required'] || c.errors['soloEspacios']) {
      return campo === 'nombre' ? 'Escribe tu nombre.' : 'Escribe tu WhatsApp.';
    }
    if (c.errors['pattern']) {
      return campo === 'nombre' ? 'Solo se permiten letras.' : 'Debe tener exactamente 9 números.';
    }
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
