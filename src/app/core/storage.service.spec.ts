import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('guarda, lee y borra valores en localStorage y sessionStorage', () => {
    const service = TestBed.inject(StorageService);

    service.guardar('test.local', { a: 1 }, 'local');
    service.guardar('test.session', ['x', 'y'], 'session');

    expect(service.leer<{ a: number }>('test.local', 'local')).toEqual({ a: 1 });
    expect(service.leer<string[]>('test.session', 'session')).toEqual(['x', 'y']);

    service.borrar('test.local', 'local');
    expect(service.leer('test.local', 'local')).toBeNull();
  });

  it('devuelve null si el JSON almacenado está corrupto', () => {
    const service = TestBed.inject(StorageService);
    localStorage.setItem('test.corrupt', '{no-es-json');

    expect(service.leer('test.corrupt')).toBeNull();
  });

  it('no falla ni lee storage cuando corre en SSR (server)', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
    const service = TestBed.inject(StorageService);

    service.guardar('test.ssr', { ok: true });
    expect(service.leer('test.ssr')).toBeNull();
    expect(localStorage.getItem('test.ssr')).toBeNull();
  });
});
