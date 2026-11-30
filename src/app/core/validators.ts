import { AbstractControl, ValidationErrors } from '@angular/forms';

export const NAME_PATTERN = /^[A-Za-zÁÉÍÓÚáéíóúÑñ\s]+$/;
export const PHONE_PATTERN = /^[0-9]{9}$/;
export const PERU_MOBILE_PATTERN = /^9[0-9]{8}$/;

const FAKE_PHONES = new Set(['123456789', '987654321', '912345678', '998877665']);

/** Rejects empty or whitespace-only strings. */
export function notBlankValidator(control: AbstractControl): ValidationErrors | null {
  const text = String(control.value ?? '');
  return text.trim().length > 0 ? null : { blank: true };
}

/** Validates that a 9-digit Peruvian mobile number starts with 9 and is not obviously fake. */
export function mobilePhoneValidator(control: AbstractControl): ValidationErrors | null {
  const digits = String(control.value ?? '');
  if (digits.length !== 9) return null;
  if (!digits.startsWith('9')) return { phone: 'El celular debe empezar con 9.' };
  const isFake = /^(\d)\1+$/.test(digits) || FAKE_PHONES.has(digits);
  return isFake ? { phone: 'Ingresa un número de celular real.' } : null;
}

/** Safely reads `.value` from input/select/textarea events without `$any()`. */
export function readEventValue(event: Event): string {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
    return target.value;
  }
  return '';
}
