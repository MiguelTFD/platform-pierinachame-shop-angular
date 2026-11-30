import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiUrl } from '../../../core/api.config';
import { AuthTokenService } from '../../../core/auth-token.service';
import { AppointmentDrawerComponent } from './appointment-drawer.component';

@Component({
  standalone: true,
  imports: [AppointmentDrawerComponent],
  template: `<app-appointment-drawer [open]="open" [initialDate]="'2026-12-10'" (created)="created = true" (close)="closed = true" />`,
})
class HostSlotDrawerComponent {
  open = false;
  created = false;
  closed = false;
}

describe('AppointmentDrawerComponent (slot batch creator)', () => {
  let httpMock: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [HostSlotDrawerComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    httpMock = TestBed.inject(HttpTestingController);
    TestBed.inject(AuthTokenService).save({
      kind: 'staff',
      accessToken: 'jwt',
      expiresAt: Date.now() + 60000,
      email: 'ana@pierinachame.studio',
      name: 'Ana Torres',
      roles: ['ROLE_SPECIALIST', 'ROLE_STAFF'],
      staffRole: 'professional',
      specialistId: 'spec-1',
    });
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('publishes batch slots for the signed-in specialist via POST /api/v1/schedules/specialists/{id}/slots', async () => {
    const fixture = TestBed.createComponent(HostSlotDrawerComponent);
    fixture.componentInstance.open = true;
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('#slot-batch-form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));

    const req = httpMock.expectOne(apiUrl('/api/v1/schedules/specialists/spec-1/slots'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body.slots.length).toBe(9); // 09:00 to 18:00 in 60-min blocks
    expect(req.request.body.slots[0]).toEqual({ slotDate: '2026-12-10', startTime: '09:00', endTime: '10:00' });
    req.flush([]);

    await fixture.whenStable();
    expect(fixture.componentInstance.created).toBeTrue();
    expect(fixture.componentInstance.closed).toBeTrue();
  });
});
