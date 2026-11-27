import { Cita } from './models';

export interface BarraDato {
  etiqueta: string;
  valor: number;
  porcentaje: number;
}

export interface ResumenClienta {
  nombre: string;
  celular: string;
  visitas: number;
  ultima: string;
  proxima: string;
  gastado: number;
}

export function normalizarBarras(datos: { etiqueta: string; valor: number }[]): BarraDato[] {
  const max = Math.max(1, ...datos.map((d) => d.valor));
  return datos.map((d) => ({ ...d, porcentaje: (d.valor / max) * 100 }));
}

export function agruparConteo(citas: Cita[], clave: (c: Cita) => string, limite?: number): BarraDato[] {
  const mapa = new Map<string, number>();
  for (const c of citas) {
    const k = clave(c);
    mapa.set(k, (mapa.get(k) ?? 0) + 1);
  }
  const ordenado = [...mapa.entries()]
    .map(([etiqueta, valor]) => ({ etiqueta, valor }))
    .sort((a, b) => b.valor - a.valor);
  return normalizarBarras(limite ? ordenado.slice(0, limite) : ordenado);
}

export function agruparIngresos(citas: Cita[], clave: (c: Cita) => string): BarraDato[] {
  const mapa = new Map<string, number>();
  for (const c of citas) {
    if (!c.pago) continue;
    const k = clave(c);
    mapa.set(k, (mapa.get(k) ?? 0) + c.pago.monto);
  }
  const ordenado = [...mapa.entries()]
    .map(([etiqueta, valor]) => ({ etiqueta, valor }))
    .sort((a, b) => b.valor - a.valor);
  return normalizarBarras(ordenado);
}

export function resumirClientas(citas: Cita[], hoy: string): ResumenClienta[] {
  const mapa = new Map<string, ResumenClienta>();
  for (const c of citas) {
    const clave = c.celular || c.nombre;
    const actual = mapa.get(clave) ?? {
      nombre: c.nombre,
      celular: c.celular,
      visitas: 0,
      ultima: '',
      proxima: '',
      gastado: 0,
    };

    if (c.estado === 'atendida') {
      actual.visitas += 1;
      actual.gastado += c.pago?.monto ?? 0;
      if (c.fecha > actual.ultima) actual.ultima = c.fecha;
    }
    if (c.fecha >= hoy && c.estado !== 'cancelada' && c.estado !== 'atendida'
      && (!actual.proxima || c.fecha < actual.proxima)) {
      actual.proxima = c.fecha;
    }
    actual.nombre = c.nombre;
    mapa.set(clave, actual);
  }
  return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}
