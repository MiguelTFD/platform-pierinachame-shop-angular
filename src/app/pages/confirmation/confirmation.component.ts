import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppointmentsService } from '../../core/appointments.service';
import { formatTimeAMPM, longDate } from '../../core/dates';
import { Appointment } from '../../core/models';
import { SiteFooterComponent } from '../../layout/site-footer/site-footer.component';
import { SiteHeaderComponent } from '../../layout/site-header/site-header.component';

@Component({
  standalone: true,
  selector: 'app-confirmation',
  imports: [SiteHeaderComponent, SiteFooterComponent, RouterLink],
  templateUrl: './confirmation.component.html'
})
export class ConfirmationComponent {
  private readonly appointments = inject(AppointmentsService);

  protected readonly appointment = signal<Appointment | null>(null);
  protected readonly whatsappUrl = computed(() => {
    const current = this.appointment();
    return current ? this.appointments.studioWhatsappUrl(current) : '';
  });
  protected readonly longDate = longDate;
  protected readonly formatTimeAMPM = formatTimeAMPM;

  constructor() {
    afterNextRender(() => {
      const last = this.appointments.getLast();
      if (last) this.appointment.set(last);
    });
  }
}
