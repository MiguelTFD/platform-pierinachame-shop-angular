import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppointmentsService } from '../../../core/appointments.service';
import { Appointment, CONSULTATION_SERVICE } from '../../../core/models';
import { AppointmentDrawerComponent } from './appointment-drawer.component';

@Component({
  standalone: true,
  imports: [AppointmentDrawerComponent],
  template: `<app-appointment-drawer [open]="open" [appointment]="appointment" (close)="closed = true" />`,
})
class HostAppointmentDrawerComponent {
  open = false;
  appointment: Appointment | null = null;
  closed = false;
}

describe('AppointmentDrawerComponent', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('pcAppointments.v2', JSON.stringify([]));
  });

  it('allows editing and saving a web consultation appointment without clearing its time', () => {
    TestBed.configureTestingModule({ imports: [HostAppointmentDrawerComponent] });
    const appointments = TestBed.inject(AppointmentsService);
    const created = appointments.create({
      mode: 'Solicitar evaluación',
      clientName: 'Laura Salas',
      phone: '951234870',
      service: CONSULTATION_SERVICE,
      category: '',
      professionalId: 'PRO-1',
      date: '2026-05-05',
      time: '10:00',
      duration: 60,
      price: 0,
      status: 'pendiente',
      payment: null,
      source: 'web',
    });

    const fixture = TestBed.createComponent(HostAppointmentDrawerComponent);
    fixture.componentInstance.appointment = created;
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#appointment-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(fixture.componentInstance.closed).toBeTrue();
    expect(appointments.getById(created.id)?.service).toBe(CONSULTATION_SERVICE);
    expect(appointments.getById(created.id)?.time).toBe('10:00');
  });
});
