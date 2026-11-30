import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('saves, reads, and removes values in localStorage and sessionStorage', () => {
    const service = TestBed.inject(StorageService);

    service.save('test.local', { a: 1 }, 'local');
    service.save('test.session', ['x', 'y'], 'session');

    expect(service.read<{ a: number }>('test.local', 'local')).toEqual({ a: 1 });
    expect(service.read<string[]>('test.session', 'session')).toEqual(['x', 'y']);

    service.remove('test.local', 'local');
    expect(service.read('test.local', 'local')).toBeNull();
  });

  it('returns null when stored JSON is corrupted', () => {
    const service = TestBed.inject(StorageService);
    localStorage.setItem('test.corrupt', '{not-json');

    expect(service.read('test.corrupt')).toBeNull();
  });

  it('does not access browser storage during SSR', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: PLATFORM_ID, useValue: 'server' }],
    });
    const service = TestBed.inject(StorageService);

    service.save('test.ssr', { ok: true });
    expect(service.read('test.ssr')).toBeNull();
    expect(localStorage.getItem('test.ssr')).toBeNull();
  });
});
