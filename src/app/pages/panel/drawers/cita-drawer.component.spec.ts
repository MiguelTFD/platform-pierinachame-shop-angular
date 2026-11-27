import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CitasService } from '../../../core/citas.service';
import { Cita, SERVICIO_ASESORIA } from '../../../core/models';
import { CitaDrawerComponent } from './cita-drawer.component';

@Component({
  standalone: true,
  imports: [CitaDrawerComponent],
  template: `<app-cita-drawer [abierto]="abierto" [cita]="cita" (cerrar)="cerrado = true" />`,
})
class HostCitaDrawerComponent {
  abierto = false;
  cita: Cita | null = null;
  cerrado = false;
}

describe('CitaDrawerComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('pcCitas.v1', JSON.stringify([]));
  });

  it('permite editar y guardar una cita web de asesoría sin perder la hora', () => {
    TestBed.configureTestingModule({ imports: [HostCitaDrawerComponent] });
    const citas = TestBed.inject(CitasService);
    const creada = citas.crear({
      modo: 'Solicitar evaluación',
      nombre: 'Laura Salas',
      celular: '951234870',
      servicio: SERVICIO_ASESORIA,
      categoria: '',
      profesionalId: 'PRO-1',
      fecha: '2026-05-05',
      hora: '10:00',
      duracion: 60,
      precio: 0,
      estado: 'pendiente',
      pago: null,
      origen: 'web',
    });

    const fixture = TestBed.createComponent(HostCitaDrawerComponent);
    fixture.componentInstance.cita = creada;
    fixture.componentInstance.abierto = true;
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#cita-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.componentInstance.cerrado).toBeTrue();
    expect(citas.porId(creada.id)?.servicio).toBe(SERVICIO_ASESORIA);
    expect(citas.porId(creada.id)?.hora).toBe('10:00');
  });
});
