import { Injectable } from '@angular/core';
import { Coleccion } from './coleccion';
import { MINUTO_CIERRE, fechaLarga, horaAMPM, hoyISO, minutos, sumarDias } from './fechas';
import { enlaceWhatsapp, enlaceWhatsappPeru } from './formato';
import { Cita, EstadoCita, MetodoPago, Profesional } from './models';
import { generarCitasDemo } from '../data/citas.demo';
import { WHATSAPP } from '../data/sitio.data';

@Injectable({ providedIn: 'root' })
export class CitasService extends Coleccion<Cita> {
  private readonly CLAVE_ULTIMA = 'pcUltimaCita';
  private oyentes: ((nuevas: Cita[]) => void)[] = [];

  constructor() {
    super();
    this.iniciar('pcCitas.v1', generarCitasDemo);
  }

  private siguienteId(): string {
    return this.siguienteCodigo('CIT', 4);
  }

  /** ¿La profesional está libre de "hora" a "hora + duración" ese día? */
  estaLibre(profesionalId: string, fecha: string, hora: string, duracion: number, ignorarId = ''): boolean {
    const ini = minutos(hora);
    const fin = ini + duracion;
    if (fin > MINUTO_CIERRE) return false;
    return !this.lista().some((c) =>
      c.id !== ignorarId
      && c.profesionalId === profesionalId
      && c.fecha === fecha
      && c.estado !== 'cancelada'
      && ini < minutos(c.hora) + c.duracion
      && minutos(c.hora) < fin,
    );
  }

  /** ¿Hay alguna profesional libre a esa hora? */
  hayLibre(candidatas: Profesional[], fecha: string, hora: string, duracion: number): boolean {
    return candidatas.some((p) => this.estaLibre(p.id, fecha, hora, duracion));
  }

  /** Elige la profesional libre con menor carga ese día y esa semana. */
  asignarJusta(candidatas: Profesional[], fecha: string, hora: string, duracion: number): Profesional | undefined {
    const libres = candidatas.filter((p) => this.estaLibre(p.id, fecha, hora, duracion));
    if (libres.length <= 1) return libres[0];

    const finSemana = sumarDias(fecha, 6);
    const porDia = new Map<string, number>();
    const porSemana = new Map<string, number>();

    for (const c of this.lista()) {
      if (c.estado === 'cancelada') continue;
      if (c.fecha === fecha) porDia.set(c.profesionalId, (porDia.get(c.profesionalId) ?? 0) + 1);
      if (c.fecha >= fecha && c.fecha <= finSemana) {
        porSemana.set(c.profesionalId, (porSemana.get(c.profesionalId) ?? 0) + 1);
      }
    }

    return [...libres].sort((a, b) =>
      (porDia.get(a.id) ?? 0) - (porDia.get(b.id) ?? 0)
      || (porSemana.get(a.id) ?? 0) - (porSemana.get(b.id) ?? 0),
    )[0];
  }

  alLlegarCitas(fn: (nuevas: Cita[]) => void): () => void {
    this.oyentes.push(fn);
    return () => (this.oyentes = this.oyentes.filter((o) => o !== fn));
  }

  protected override alSincronizar(anterior: Cita[], nueva: Cita[]): void {
    const ids = new Set(anterior.map((c) => c.id));
    const nuevas = nueva.filter((c) => !ids.has(c.id));
    if (nuevas.length) this.oyentes.forEach((fn) => fn(nuevas));
  }

  /* ---------- acciones ---------- */

  crear(datos: Omit<Cita, 'id'>): Cita {
    const cita: Cita = { id: this.siguienteId(), ...datos };
    this.agregar(cita);
    return cita;
  }

  override actualizar(id: string, cambios: Partial<Cita>): void {
    const normalizados: Partial<Cita> =
      cambios.estado && cambios.estado !== 'atendida' && cambios.pago === undefined
        ? { ...cambios, pago: null }
        : cambios;
    super.actualizar(id, normalizados);
  }

  /** La web guarda aquí la cita recién pedida para mostrarla en la confirmación */
  recordarUltima(id: string): void {
    this.storage.guardar(this.CLAVE_ULTIMA, id);
  }

  ultima(): Cita | undefined {
    const id = this.storage.leer<string>(this.CLAVE_ULTIMA);
    return id ? this.porId(id) : undefined;
  }

  cambiarEstado(id: string, estado: EstadoCita): void {
    this.actualizar(id, { estado });
  }

  cobrar(id: string, metodo: MetodoPago): void {
    const c = this.porId(id);
    if (c) this.actualizar(id, { estado: 'atendida', pago: { metodo, monto: c.precio, fecha: hoyISO() } });
  }

  enlaceWhatsapp(c: Cita): string {
    const mensaje = `Hola Pierina Chame Studio 🤎, soy *${c.nombre}*. Quisiera confirmar mi *${c.modo}* para *${c.servicio}*`
      + ` el *${fechaLarga(c.fecha)}* a las *${horaAMPM(c.hora)}*. Mi número es ${c.celular}.`;
    return enlaceWhatsapp(WHATSAPP, mensaje);
  }

  enlaceClienta(c: Cita): string {
    const mensaje = `Hola ${c.nombre.split(' ')[0]} 🤍, te escribimos de Pierina Chame Studio para confirmar tu cita de *${c.servicio}* el *${fechaLarga(c.fecha)}* a las *${horaAMPM(c.hora)}*.`;
    return enlaceWhatsappPeru(c.celular, mensaje);
  }
}
