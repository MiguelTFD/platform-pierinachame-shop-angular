import {
  HORA_APERTURA,
  HORA_CIERRE,
  HORARIOS,
  deISO,
  deMinutos,
  estaAbierto,
  fechaCorta,
  fechaLarga,
  horaAMPM,
  iniciales,
  inicioSemana,
  minutos,
  nombreDia,
  nombreMes,
  proximosDiasAbiertos,
  soles,
  sumarDias,
} from './fechas';

describe('fechas', () => {
  it('genera 24 franjas de 30 minutos desde las 09:00 hasta las 20:30', () => {
    expect(HORA_APERTURA).toBe('09:00');
    expect(HORA_CIERRE).toBe('21:00');
    expect(HORARIOS.length).toBe(24);
    expect(HORARIOS[0]).toBe('09:00');
    expect(HORARIOS[HORARIOS.length - 1]).toBe('20:30');
  });

  it('convierte fechas ISO y suma días cruzando mes y año', () => {
    const fecha = deISO('2026-03-31');
    expect(fecha.getFullYear()).toBe(2026);
    expect(fecha.getMonth()).toBe(2);
    expect(fecha.getDate()).toBe(31);

    expect(sumarDias('2026-03-31', 1)).toBe('2026-04-01');
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('marca domingo como cerrado y lunes a sábado como abiertos', () => {
    expect(estaAbierto('2026-05-03')).toBeFalse(); // domingo
    expect(estaAbierto('2026-05-04')).toBeTrue();  // lunes
    expect(estaAbierto('2026-05-09')).toBeTrue();  // sábado
  });

  it('formatea fechas cortas, largas, día y mes en español', () => {
    expect(fechaCorta('2026-05-04')).toBe('lun 4 may');
    expect(fechaLarga('2026-05-04')).toBe('lunes 4 de may');
    expect(nombreDia('2026-05-03')).toBe('dom');
    expect(nombreMes('2026-12-15')).toBe('dic');
  });

  it('convierte entre HH:MM, minutos y formato 12h AM/PM', () => {
    expect(minutos('09:30')).toBe(570);
    expect(deMinutos(570)).toBe('09:30');
    expect(horaAMPM('')).toBe('');
    expect(horaAMPM('00:15')).toBe('12:15 a. m.');
    expect(horaAMPM('09:00')).toBe('9:00 a. m.');
    expect(horaAMPM('12:00')).toBe('12:00 p. m.');
    expect(horaAMPM('14:30')).toBe('2:30 p. m.');
  });

  it('calcula el inicio de semana en lunes incluso cuando cae domingo', () => {
    expect(inicioSemana('2026-05-04')).toBe('2026-05-04'); // lunes
    expect(inicioSemana('2026-05-06')).toBe('2026-05-04'); // miércoles
    expect(inicioSemana('2026-05-10')).toBe('2026-05-04'); // domingo
  });

  it('retorna exactamente n días abiertos sin incluir domingos', () => {
    const dias = proximosDiasAbiertos(10);
    expect(dias.length).toBe(10);
    expect(dias.every((d) => estaAbierto(d))).toBeTrue();
  });

  it('genera iniciales de hasta dos palabras y formatea soles', () => {
    expect(iniciales('Pierina Chame Studio')).toBe('PC');
    expect(iniciales('  Camila  ')).toBe('C');
    expect(soles(80)).toBe('S/ 80');
    expect(soles(85.5)).toBe('S/ 85.5');
  });
});
