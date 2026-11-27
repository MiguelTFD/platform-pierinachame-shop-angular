import { agruparConteo, agruparIngresos, normalizarBarras, resumirClientas } from './estadisticas';
import { Cita } from './models';

function citaDemo(overrides: Partial<Cita> = {}): Cita {
  return {
    id: 'CIT-1',
    modo: 'Cita para un servicio',
    nombre: 'Andrea Molina',
    celular: '951234870',
    servicio: 'Manicure',
    categoria: 'Manos y pies',
    profesionalId: 'PRO-1',
    fecha: '2026-05-05',
    hora: '10:00',
    duracion: 45,
    precio: 35,
    estado: 'atendida',
    pago: { metodo: 'Yape', monto: 35, fecha: '2026-05-05' },
    origen: 'web',
    ...overrides,
  };
}

describe('estadisticas', () => {
  it('normaliza barras respecto al máximo sin dividir por cero', () => {
    expect(normalizarBarras([{ etiqueta: 'A', valor: 0 }])).toEqual([
      { etiqueta: 'A', valor: 0, porcentaje: 0 },
    ]);
    expect(normalizarBarras([
      { etiqueta: 'A', valor: 100 },
      { etiqueta: 'B', valor: 50 },
    ])).toEqual([
      { etiqueta: 'A', valor: 100, porcentaje: 100 },
      { etiqueta: 'B', valor: 50, porcentaje: 50 },
    ]);
  });

  it('agrupa conteos e ingresos ordenados de mayor a menor', () => {
    const citas = [
      citaDemo({ id: '1', servicio: 'Manicure', categoria: 'Manos y pies', pago: { metodo: 'Yape', monto: 35, fecha: '2026-05-05' } }),
      citaDemo({ id: '2', servicio: 'Manicure', categoria: 'Manos y pies', pago: { metodo: 'Yape', monto: 35, fecha: '2026-05-06' } }),
      citaDemo({ id: '3', servicio: 'Keratina', categoria: 'Cabello', pago: { metodo: 'Efectivo', monto: 220, fecha: '2026-05-06' } }),
    ];

    const topServicios = agruparConteo(citas, (c) => c.servicio, 1);
    expect(topServicios).toEqual([{ etiqueta: 'Manicure', valor: 2, porcentaje: 100 }]);

    const porCategoria = agruparIngresos(citas, (c) => c.categoria);
    expect(porCategoria[0]).toEqual({ etiqueta: 'Cabello', valor: 220, porcentaje: 100 });
    expect(porCategoria[1].etiqueta).toBe('Manos y pies');
    expect(porCategoria[1].valor).toBe(70);
  });

  it('resume visitas atendidas, última visita, próxima cita y gasto por clienta', () => {
    const citas = [
      citaDemo({ id: '1', nombre: 'Sofía', celular: '951000002', fecha: '2026-05-12', estado: 'confirmada', pago: null }),
      citaDemo({ id: '2', nombre: 'Andrea', celular: '951000001', fecha: '2026-05-01', estado: 'atendida', pago: { metodo: 'Yape', monto: 50, fecha: '2026-05-01' } }),
      citaDemo({ id: '3', nombre: 'Andrea', celular: '951000001', fecha: '2026-05-06', estado: 'atendida', pago: { metodo: 'Plin', monto: 70, fecha: '2026-05-06' } }),
      citaDemo({ id: '4', nombre: 'Andrea', celular: '951000001', fecha: '2026-05-15', estado: 'pendiente', pago: null }),
    ];

    expect(resumirClientas(citas, '2026-05-10')).toEqual([
      { nombre: 'Andrea', celular: '951000001', visitas: 2, ultima: '2026-05-06', proxima: '2026-05-15', gastado: 120 },
      { nombre: 'Sofía', celular: '951000002', visitas: 0, ultima: '', proxima: '2026-05-12', gastado: 0 },
    ]);
  });
});
