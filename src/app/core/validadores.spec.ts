import { FormControl } from '@angular/forms';
import { leerValorEvento, noSoloEspacios, validarCelular } from './validadores';

describe('validadores', () => {
  it('rechaza valores vacíos o compuestos solo por espacios', () => {
    expect(noSoloEspacios(new FormControl(''))).toEqual({ soloEspacios: true });
    expect(noSoloEspacios(new FormControl('   \t '))).toEqual({ soloEspacios: true });
    expect(noSoloEspacios(new FormControl('  Ana  '))).toBeNull();
  });

  it('valida celulares peruanos reales de 9 dígitos que inicien en 9', () => {
    expect(validarCelular(new FormControl('951234870'))).toBeNull();
    expect(validarCelular(new FormControl('12345'))).toBeNull(); // longitud la valida pattern
    expect(validarCelular(new FormControl('851234870'))).toEqual({ celular: 'El celular debe empezar con 9.' });
    expect(validarCelular(new FormControl('999999999'))).toEqual({ celular: 'Ingresa un número de celular real.' });
    expect(validarCelular(new FormControl('987654321'))).toEqual({ celular: 'Ingresa un número de celular real.' });
  });

  it('extrae el valor de eventos de input y select de forma segura', () => {
    const input = document.createElement('input');
    input.value = 'hola';
    expect(leerValorEvento({ target: input } as unknown as Event)).toBe('hola');
    expect(leerValorEvento({ target: null } as unknown as Event)).toBe('');
  });
});
