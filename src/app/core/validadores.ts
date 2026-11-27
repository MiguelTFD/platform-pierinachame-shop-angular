import { AbstractControl, ValidationErrors } from '@angular/forms';

export const PATRON_NOMBRE = /^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]+$/;
export const PATRON_CELULAR = /^[0-9]{9}$/;
export const PATRON_CELULAR_PERU = /^9[0-9]{8}$/;

const CELULARES_FALSOS = new Set(['123456789', '987654321', '912345678', '998877665']);

/** Rechaza cadenas vacías o compuestas únicamente por espacios. */
export function noSoloEspacios(control: AbstractControl): ValidationErrors | null {
  const texto = String(control.value ?? '');
  return texto.trim().length > 0 ? null : { soloEspacios: true };
}

/** Valida que un celular de 9 dígitos empiece con 9 y no sea un patrón obviamente ficticio. */
export function validarCelular(control: AbstractControl): ValidationErrors | null {
  const num = String(control.value ?? '');
  if (num.length !== 9) return null;
  if (!num.startsWith('9')) return { celular: 'El celular debe empezar con 9.' };
  const falso = /^(\d)\1+$/.test(num) || CELULARES_FALSOS.has(num);
  return falso ? { celular: 'Ingresa un número de celular real.' } : null;
}

/** Lee de forma tipada el `value` de un evento de input/select sin recurrir a `$any()`. */
export function leerValorEvento(evento: Event): string {
  const target = evento.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
    return target.value;
  }
  return '';
}
