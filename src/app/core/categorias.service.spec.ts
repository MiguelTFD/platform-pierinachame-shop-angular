import { TestBed } from '@angular/core/testing';
import { CategoriasService } from './categorias.service';
import { ProductosService } from './productos.service';
import { ProfesionalesService } from './profesionales.service';
import { ServiciosService } from './servicios.service';

describe('CategoriasService', () => {
  let categorias: CategoriasService;
  let servicios: ServiciosService;
  let productos: ProductosService;
  let profesionales: ProfesionalesService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    categorias = TestBed.inject(CategoriasService);
    servicios = TestBed.inject(ServiciosService);
    productos = TestBed.inject(ProductosService);
    profesionales = TestBed.inject(ProfesionalesService);
  });

  it('agrega categorías nuevas y rechaza vacías o duplicadas sin distinguir mayúsculas', () => {
    expect(categorias.agregar('   ')).toBeFalse();
    expect(categorias.agregar('manos y pies')).toBeFalse();
    expect(categorias.agregar('Spa Capilar')).toBeTrue();
    expect(categorias.lista()).toContain('Spa Capilar');
  });

  it('renombra la categoría en servicios, productos y profesionales', () => {
    expect(categorias.renombrar('Manos y pies', 'Manicure')).toBeTrue();

    expect(categorias.lista()).toContain('Manicure');
    expect(categorias.lista()).not.toContain('Manos y pies');
    expect(servicios.lista().some((s) => s.cat === 'Manos y pies')).toBeFalse();
    expect(servicios.lista().some((s) => s.cat === 'Manicure')).toBeTrue();
    expect(productos.lista().some((p) => p.categoria === 'Manos y pies')).toBeFalse();
    expect(profesionales.lista().some((p) => p.categorias.includes('Manos y pies'))).toBeFalse();
  });

  it('mueve servicios y productos a la categoría destino al eliminar con moverA', () => {
    const antesManos = servicios.lista().filter((s) => s.cat === 'Manos y pies').length;
    const antesCabello = servicios.lista().filter((s) => s.cat === 'Cabello').length;

    categorias.eliminar('Manos y pies', 'Cabello');

    expect(categorias.lista()).not.toContain('Manos y pies');
    expect(servicios.lista().filter((s) => s.cat === 'Cabello').length).toBe(antesCabello + antesManos);
    expect(productos.lista().some((p) => p.categoria === 'Manos y pies')).toBeFalse();
    expect(profesionales.lista().some((p) => p.categorias.includes('Manos y pies'))).toBeFalse();
  });

  it('borra servicios y desvincula productos sin dejar referencias huérfanas al eliminar sin destino', () => {
    const totalProductosAntes = productos.lista().length;
    categorias.eliminar('Manos y pies');

    expect(categorias.lista()).not.toContain('Manos y pies');
    expect(servicios.lista().some((s) => s.cat === 'Manos y pies')).toBeFalse();
    expect(productos.lista().length).toBe(totalProductosAntes);
    expect(productos.lista().some((p) => p.categoria === 'Manos y pies')).toBeFalse();
  });
});
