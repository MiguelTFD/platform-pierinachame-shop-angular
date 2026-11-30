import {
  appointmentStatusLabel,
  buildPeruWhatsappUrl,
  buildWhatsappUrl,
  calculateCommission,
  compareAppointmentsByDateTime,
  formatCurrency,
  getInitials,
  normalizeTimeHHMM,
  paymentStatusLabel,
} from './format';

describe('format', () => {
  it('extracts up to two initials and ignores extra whitespace', () => {
    expect(getInitials('Pierina Chame Studio')).toBe('PC');
    expect(getInitials('  Camila   ')).toBe('C');
    expect(getInitials('   ')).toBe('');
  });

  it('formats amounts in Peruvian soles', () => {
    expect(formatCurrency(80)).toBe('S/ 80');
    expect(formatCurrency(85.5)).toBe('S/ 85.5');
  });

  it('calculates commissions rounded to two decimals', () => {
    expect(calculateCommission(100)).toBe(40);
    expect(calculateCommission(35.33, 0.4)).toBe(14.13);
  });

  it('builds WhatsApp URLs with and without message and Peru prefix', () => {
    expect(buildWhatsappUrl('51929247255')).toBe('https://wa.me/51929247255');
    expect(buildWhatsappUrl('51929247255', 'Hola mundo')).toBe('https://wa.me/51929247255?text=Hola%20mundo');
    expect(buildPeruWhatsappUrl('987654321')).toBe('https://wa.me/51987654321');
  });

  it('maps API status/payment enums to Spanish display labels and normalizes LocalTime', () => {
    expect(normalizeTimeHHMM('14:30:00')).toBe('14:30');
    expect(appointmentStatusLabel('CONFIRMED')).toBe('Confirmada');
    expect(paymentStatusLabel('PAID')).toBe('Pagado');
  });

  it('sorts appointments chronologically by slotDate and startTime', () => {
    const list = [
      { slotDate: '2026-05-06', startTime: '09:00:00' },
      { slotDate: '2026-05-05', startTime: '15:00:00' },
      { slotDate: '2026-05-05', startTime: '10:30:00' },
    ];
    expect(list.sort(compareAppointmentsByDateTime)).toEqual([
      { slotDate: '2026-05-05', startTime: '10:30:00' },
      { slotDate: '2026-05-05', startTime: '15:00:00' },
      { slotDate: '2026-05-06', startTime: '09:00:00' },
    ]);
  });
});
