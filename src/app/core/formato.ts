import { Cita } from './models';
import { COMISION } from '../data/usuarios.data';

const PREFIJO_PERU = '51';

export function iniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('');
}

export function soles(n: number): string {
  return 'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

export function comisionDe(precio: number, tasa = COMISION): number {
  return Math.round(precio * tasa * 100) / 100;
}

export function enlaceWhatsapp(numero: string, mensaje?: string): string {
  const base = `https://wa.me/${numero}`;
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base;
}

export function enlaceWhatsappPeru(celular: string, mensaje?: string): string {
  return enlaceWhatsapp(`${PREFIJO_PERU}${celular}`, mensaje);
}

export function compararCitaCronologica(
  a: Pick<Cita, 'fecha' | 'hora'>,
  b: Pick<Cita, 'fecha' | 'hora'>,
): number {
  return (a.fecha + a.hora).localeCompare(b.fecha + b.hora);
}
