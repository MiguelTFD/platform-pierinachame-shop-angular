const SHORT_DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const LONG_DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const SHORT_MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const LONG_MONTHS = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const OPENING_TIME = '09:00';
export const CLOSING_TIME = '21:00';
export const SLOT_STEP_MINUTES = 30;
const CLOSED_WEEKDAYS: number[] = [];

export function toMinutes(time: string): number {
  const [hours, mins] = time.split(':').map(Number);
  return hours * 60 + mins;
}

export function fromMinutes(totalMinutes: number): string {
  return String(Math.floor(totalMinutes / 60)).padStart(2, '0') + ':' + String(totalMinutes % 60).padStart(2, '0');
}

export const OPENING_MINUTE = toMinutes(OPENING_TIME);
export const CLOSING_MINUTE = toMinutes(CLOSING_TIME);

export const TIME_SLOTS: string[] = Array.from(
  { length: Math.floor((CLOSING_MINUTE - OPENING_MINUTE) / SLOT_STEP_MINUTES) },
  (_, index) => fromMinutes(OPENING_MINUTE + index * SLOT_STEP_MINUTES),
);

export function todayISO(): string {
  return toISO(new Date());
}

function toISO(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function fromISO(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(iso: string, days: number): string {
  const date = fromISO(iso);
  date.setDate(date.getDate() + days);
  return toISO(date);
}

function weekdayOf(iso: string): number {
  return fromISO(iso).getDay();
}

export function isOpenDay(iso: string): boolean {
  return !CLOSED_WEEKDAYS.includes(weekdayOf(iso));
}

export function shortDate(iso: string): string {
  const date = fromISO(iso);
  return `${SHORT_DAYS[date.getDay()]} ${date.getDate()} ${SHORT_MONTHS[date.getMonth()]}`;
}

export function longDate(iso: string): string {
  const date = fromISO(iso);
  return `${LONG_DAYS[date.getDay()]} ${date.getDate()} de ${SHORT_MONTHS[date.getMonth()]}`;
}

export function dayName(iso: string): string {
  return SHORT_DAYS[fromISO(iso).getDay()];
}

export function monthName(iso: string): string {
  return SHORT_MONTHS[fromISO(iso).getMonth()];
}

/** '14:30' → '2:30' */
export function time12HourCompact(time: string): string {
  if (!time) return '';
  const [hours, mins] = time.split(':').map(Number);
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(mins).padStart(2, '0')}`;
}

/** '14:30' → '2:30 p. m.' */
export function formatTimeAMPM(time: string): string {
  if (!time) return '';
  const [hours] = time.split(':').map(Number);
  return `${time12HourCompact(time)} ${hours < 12 ? 'a. m.' : 'p. m.'}`;
}

export function currentTime(): string {
  const now = new Date();
  return fromMinutes(now.getHours() * 60 + now.getMinutes());
}

/** Next N open studio days starting from today */
export function nextOpenDays(count: number): string[] {
  const days: string[] = [];
  let cursor = todayISO();
  while (days.length < count) {
    if (isOpenDay(cursor)) days.push(cursor);
    cursor = addDays(cursor, 1);
  }
  return days;
}

export function startOfWeek(iso: string): string {
  const day = weekdayOf(iso);
  return addDays(iso, day === 0 ? -6 : 1 - day);
}

/** Last N months for dropdown selectors (YYYY-MM value and Spanish display label) */
export function recentMonths(count = 3, reference = fromISO(todayISO())): { value: string; label: string }[] {
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(reference.getFullYear(), reference.getMonth() - index, 1);
    const value = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
    return { value, label: `${LONG_MONTHS[date.getMonth()]} ${date.getFullYear()}` };
  });
}
