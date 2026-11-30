import {
  CLOSING_MINUTE,
  CLOSING_TIME,
  OPENING_MINUTE,
  OPENING_TIME,
  TIME_SLOTS,
  addDays,
  dayName,
  formatTimeAMPM,
  fromISO,
  fromMinutes,
  isOpenDay,
  longDate,
  monthName,
  nextOpenDays,
  recentMonths,
  shortDate,
  startOfWeek,
  time12HourCompact,
  toMinutes,
} from './dates';

describe('dates', () => {
  it('generates 24 thirty-minute slots derived from opening and closing times', () => {
    expect(OPENING_TIME).toBe('09:00');
    expect(CLOSING_TIME).toBe('21:00');
    expect(OPENING_MINUTE).toBe(540);
    expect(CLOSING_MINUTE).toBe(1260);
    expect(TIME_SLOTS.length).toBe(24);
    expect(TIME_SLOTS[0]).toBe('09:00');
    expect(TIME_SLOTS[TIME_SLOTS.length - 1]).toBe('20:30');
  });

  it('parses ISO dates and adds days across month and year boundaries', () => {
    const date = fromISO('2026-03-31');
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(2);
    expect(date.getDate()).toBe(31);

    expect(addDays('2026-03-31', 1)).toBe('2026-04-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
  });

  it('marks Sunday as closed and Monday through Saturday as open', () => {
    expect(isOpenDay('2026-05-03')).toBeFalse();
    expect(isOpenDay('2026-05-04')).toBeTrue();
    expect(isOpenDay('2026-05-09')).toBeTrue();
  });

  it('formats short dates, long dates, day, and month labels in Spanish', () => {
    expect(shortDate('2026-05-04')).toBe('lun 4 may');
    expect(longDate('2026-05-04')).toBe('lunes 4 de may');
    expect(dayName('2026-05-03')).toBe('dom');
    expect(monthName('2026-12-15')).toBe('dic');
  });

  it('converts between HH:MM, minutes, and 12-hour formats', () => {
    expect(toMinutes('09:30')).toBe(570);
    expect(fromMinutes(570)).toBe('09:30');
    expect(time12HourCompact('')).toBe('');
    expect(time12HourCompact('00:15')).toBe('12:15');
    expect(time12HourCompact('14:30')).toBe('2:30');
    expect(formatTimeAMPM('')).toBe('');
    expect(formatTimeAMPM('00:15')).toBe('12:15 a. m.');
    expect(formatTimeAMPM('09:00')).toBe('9:00 a. m.');
    expect(formatTimeAMPM('12:00')).toBe('12:00 p. m.');
    expect(formatTimeAMPM('14:30')).toBe('2:30 p. m.');
  });

  it('computes Monday as start of week including Sundays', () => {
    expect(startOfWeek('2026-05-04')).toBe('2026-05-04');
    expect(startOfWeek('2026-05-06')).toBe('2026-05-04');
    expect(startOfWeek('2026-05-10')).toBe('2026-05-04');
  });

  it('returns exactly N open days excluding Sundays', () => {
    const days = nextOpenDays(10);
    expect(days.length).toBe(10);
    expect(days.every((day) => isOpenDay(day))).toBeTrue();
  });

  it('generates recent months crossing a year boundary', () => {
    const list = recentMonths(3, new Date(2026, 0, 15));
    expect(list).toEqual([
      { value: '2026-01', label: 'enero 2026' },
      { value: '2025-12', label: 'diciembre 2025' },
      { value: '2025-11', label: 'noviembre 2025' },
    ]);
  });
});
