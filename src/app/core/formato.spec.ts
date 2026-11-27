import {
  comisionDe,
  compararCitaCronologica,
  enlaceWhatsapp,
  enlaceWhatsappPeru,
  iniciales,
  soles,
} from './formato';

describe('formato', () => {
  it('genera iniciales de hasta dos palabras e ignora espacios múltiples', () => {
    expect(iniciales('Pierina Chame Studio')).toBe('PC');
    expect(iniciales('  Camila   ')).toBe('C');
    expect(iniciales('   ')).toBe('');
  });

  it('formatea montos en soles peruanos', () => {
    expect(soles(80)).toBe('S/ 80');
    expect(soles(85.5)).toBe('S/ 85.5');
  });

  it('calcula comisiones redondeadas a dos decimales', () => {
    expect(comisionDe(100)).toBe(40);
    expect(comisionDe(35.33, 0.4)).toBe(14.13);
  });

  it('construye enlaces de WhatsApp con y sin mensaje y con prefijo de Perú', () => {
    expect(enlaceWhatsapp('51929247255')).toBe('https://wa.me/51929247255');
    expect(enlaceWhatsapp('51929247255', 'Hola mundo')).toBe('https://wa.me/51929247255?text=Hola%20mundo');
    expect(enlaceWhatsappPeru('987654321')).toBe('https://wa.me/51987654321');
  });

  it('ordena citas cronológicamente por fecha y hora', () => {
    const lista = [
      { fecha: '2026-05-06', hora: '09:00' },
      { fecha: '2026-05-05', hora: '15:00' },
      { fecha: '2026-05-05', hora: '10:30' },
    ];
    expect(lista.sort(compararCitaCronologica)).toEqual([
      { fecha: '2026-05-05', hora: '10:30' },
      { fecha: '2026-05-05', hora: '15:00' },
      { fecha: '2026-05-06', hora: '09:00' },
    ]);
  });
});
