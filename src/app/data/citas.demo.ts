import {
  MINUTO_APERTURA, MINUTO_CIERRE, PASO_MINUTOS, deISO, deMinutos, estaAbierto, hoyISO, sumarDias,
} from '../core/fechas';
import { compararCitaCronologica } from '../core/formato';
import { Cita, EstadoCita, METODOS_PAGO } from '../core/models';
import { CLIENTAS_DEMO, PROFESIONALES_BASE, SERVICIOS_BASE } from './usuarios.data';

const DIAS_HISTORIAL = -20;
const DIAS_FUTURO = 6;
const FRANJAS_INICIO_DEMO = 20;

export function generarCitasDemo(): Cita[] {
  const hoy = hoyISO();
  let semilla = deISO(hoy).getTime() / 86400000;
  const azar = () => {
    semilla = (semilla * 9301 + 49297) % 233280;
    return semilla / 233280;
  };
  const elegir = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)];

  const citas: Cita[] = [];
  let numero = 0;

  for (let d = DIAS_HISTORIAL; d <= DIAS_FUTURO; d++) {
    const fecha = sumarDias(hoy, d);
    if (!estaAbierto(fecha)) continue;

    for (const prof of PROFESIONALES_BASE) {
      const opciones = SERVICIOS_BASE.filter((s) => prof.categorias.includes(s.cat));
      const cuantas = d < 0 ? 1 + Math.floor(azar() * 3) : Math.floor(azar() * 3);
      const ocupado: [number, number][] = [];

      for (let i = 0; i < cuantas; i++) {
        const s = elegir(opciones);
        const ini = MINUTO_APERTURA + Math.floor(azar() * FRANJAS_INICIO_DEMO) * PASO_MINUTOS;
        const fin = ini + s.dur;
        if (fin > MINUTO_CIERRE || ocupado.some(([a, b]) => ini < b && a < fin)) continue;
        ocupado.push([ini, fin]);

        const clienta = elegir(CLIENTAS_DEMO);
        const pasada = d < 0;
        const estado: EstadoCita = pasada
          ? (azar() < 0.88 ? 'atendida' : 'cancelada')
          : (azar() < 0.7 ? 'confirmada' : 'pendiente');

        citas.push({
          id: 'CIT-' + String(++numero).padStart(4, '0'),
          modo: 'Cita para un servicio',
          nombre: clienta.nombre,
          celular: clienta.celular,
          servicio: s.nombre,
          categoria: s.cat,
          profesionalId: prof.id,
          fecha,
          hora: deMinutos(ini),
          duracion: s.dur,
          precio: s.precio,
          estado,
          pago: estado === 'atendida' ? { metodo: elegir(METODOS_PAGO), monto: s.precio, fecha } : null,
          origen: azar() < 0.6 ? 'web' : 'panel',
        });
      }
    }
  }
  return citas.sort(compararCitaCronologica);
}
