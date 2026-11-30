import { FormControl } from '@angular/forms';
import { mobilePhoneValidator, notBlankValidator, readEventValue } from './validators';

describe('validators', () => {
  it('rejects empty or whitespace-only values', () => {
    expect(notBlankValidator(new FormControl(''))).toEqual({ blank: true });
    expect(notBlankValidator(new FormControl('   \t '))).toEqual({ blank: true });
    expect(notBlankValidator(new FormControl('  Ana  '))).toBeNull();
  });

  it('validates realistic 9-digit Peruvian mobile numbers starting with 9', () => {
    expect(mobilePhoneValidator(new FormControl('951234870'))).toBeNull();
    expect(mobilePhoneValidator(new FormControl('12345'))).toBeNull();
    expect(mobilePhoneValidator(new FormControl('851234870'))).toEqual({ phone: 'El celular debe empezar con 9.' });
    expect(mobilePhoneValidator(new FormControl('999999999'))).toEqual({ phone: 'Ingresa un número de celular real.' });
    expect(mobilePhoneValidator(new FormControl('987654321'))).toEqual({ phone: 'Ingresa un número de celular real.' });
  });

  it('reads input and select values safely from DOM events', () => {
    const input = document.createElement('input');
    input.value = 'hola';
    expect(readEventValue({ target: input } as unknown as Event)).toBe('hola');
    expect(readEventValue({ target: null } as unknown as Event)).toBe('');
  });
});
