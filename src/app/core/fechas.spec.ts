import {
  HORA_APERTURA,
  HORA_CIERRE,
  HORARIOS,
  MINUTO_APERTURA,
  MINUTO_CIERRE,
  deISO,
  deMinutos,
  estaAbierto,
  fechaCorta,
  fechaLarga,
  hora12SinSufijo,
  horaAMPM,
  inicioSemana,
  minutos,
  nombreDia,
  nombreMes,
  proximosDiasAbiertos,
  sumarDias,
  ultimosMeses,
} from './fechas';

describe('fechas', () => {
  it('genera 24 franjas de 30 minutos derivadas de apertura y cierre', () => {
    expect(HORA_APERTURA).toBe('09:00');
    expect(HORA_CIERRE).toBe('21:00');
    expect(MINUTO_APERTURA).toBe(540);
    expect(MINUTO_CIERRE).toBe(1260);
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
    expect(estaAbierto('2026-05-03')).toBeFalse();
    expect(estaAbierto('2026-05-04')).toBeTrue();
    expect(estaAbierto('2026-05-09')).toBeTrue();
  });

  it('formatea fechas cortas, largas, día y mes en español', () => {
    expect(fechaCorta('2026-05-04')).toBe('lun 4 may');
    expect(fechaLarga('2026-05-04')).toBe('lunes 4 de may');
    expect(nombreDia('2026-05-03')).toBe('dom');
    expect(nombreMes('2026-12-15')).toBe('dic');
  });

  it('convierte entre HH:MM, minutos y formato 12h con y sin sufijo', () => {
    expect(minutos('09:30')).toBe(570);
    expect(deMinutos(570)).toBe('09:30');
    expect(hora12SinSufijo('')).toBe('');
    expect(hora12SinSufijo('00:15')).toBe('12:15');
    expect(hora12SinSufijo('14:30')).toBe('2:30');
    expect(horaAMPM('')).toBe('');
    expect(horaAMPM('00:15')).toBe('12:15 a. m.');
    expect(horaAMPM('09:00')).toBe('9:00 a. m.');
    expect(horaAMPM('12:00')).toBe('12:00 p. m.');
    expect(horaAMPM('14:30')).toBe('2:30 p. m.');
  });

  it('calcula el inicio de semana en lunes incluso cuando cae domingo', () => {
    expect(inicioSemana('2026-05-04')).toBe('2026-05-04');
    expect(inicioSemana('2026-05-06')).toBe('2026-05-04');
    expect(inicioSemana('2026-05-10')).toBe('2026-05-04');
  });

  it('retorna exactamente n días abiertos sin incluir domingos', () => {
    const dias = proximosDiasAbiertos(10);
    expect(dias.length).toBe(10);
    expect(dias.every((d) => estaAbierto(d))).toBeTrue();
  });

  it('genera los últimos meses cruzando cambio de año correctamente', () => {
    const lista = ultimosMeses(3, new Date(2026, 0, 15)); // enero 2026
    expect(lista).toEqual([
      { valor: '2026-01', texto: 'enero 2026' },
      { valor: '2025-12', texto: 'diciembre 2025' },
      { valor: '2025-11', texto: 'noviembre 2025' },
    ]);
  });
});
