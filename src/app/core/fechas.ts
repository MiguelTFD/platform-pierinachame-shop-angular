const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const HORA_APERTURA = '09:00';
export const HORA_CIERRE = '21:00';
export const PASO_MINUTOS = 30;
const DIAS_CERRADO = [0];

export function minutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
}

export function deMinutos(total: number): string {
  return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
}

export const MINUTO_APERTURA = minutos(HORA_APERTURA);
export const MINUTO_CIERRE = minutos(HORA_CIERRE);

export const HORARIOS: string[] = Array.from(
  { length: Math.floor((MINUTO_CIERRE - MINUTO_APERTURA) / PASO_MINUTOS) },
  (_, i) => deMinutos(MINUTO_APERTURA + i * PASO_MINUTOS),
);

export function hoyISO(): string {
  return aISO(new Date());
}

function aISO(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dia = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${dia}`;
}

export function deISO(iso: string): Date {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(iso: string, n: number): string {
  const d = deISO(iso);
  d.setDate(d.getDate() + n);
  return aISO(d);
}

function diaSemana(iso: string): number {
  return deISO(iso).getDay();
}

export function estaAbierto(iso: string): boolean {
  return !DIAS_CERRADO.includes(diaSemana(iso));
}

export function fechaCorta(iso: string): string {
  const d = deISO(iso);
  return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`;
}

export function fechaLarga(iso: string): string {
  const d = deISO(iso);
  return `${DIAS_LARGOS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

export function nombreDia(iso: string): string {
  return DIAS[deISO(iso).getDay()];
}

export function nombreMes(iso: string): string {
  return MESES[deISO(iso).getMonth()];
}

/** '14:30' → '2:30' */
export function hora12SinSufijo(hora: string): string {
  if (!hora) return '';
  const [h, m] = hora.split(':').map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')}`;
}

/** '14:30' → '2:30 p. m.' */
export function horaAMPM(hora: string): string {
  if (!hora) return '';
  const [h] = hora.split(':').map(Number);
  return `${hora12SinSufijo(hora)} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

export function horaActual(): string {
  const d = new Date();
  return deMinutos(d.getHours() * 60 + d.getMinutes());
}

/** Los próximos n días en que el estudio abre, empezando hoy */
export function proximosDiasAbiertos(n: number): string[] {
  const dias: string[] = [];
  let d = hoyISO();
  while (dias.length < n) {
    if (estaAbierto(d)) dias.push(d);
    d = sumarDias(d, 1);
  }
  return dias;
}

export function inicioSemana(iso: string): string {
  const dia = diaSemana(iso);
  return sumarDias(iso, dia === 0 ? -6 : 1 - dia);
}

/** Lista de los últimos N meses para selectores (formato YYYY-MM y texto legible) */
export function ultimosMeses(cantidad = 3, referencia = deISO(hoyISO())): { valor: string; texto: string }[] {
  return Array.from({ length: cantidad }, (_, i) => {
    const fecha = new Date(referencia.getFullYear(), referencia.getMonth() - i, 1);
    const valor = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}`;
    return { valor, texto: `${MESES_LARGOS[fecha.getMonth()]} ${fecha.getFullYear()}` };
  });
}
