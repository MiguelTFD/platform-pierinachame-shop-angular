import { Component, afterNextRender, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppointmentsService } from '../../core/appointments.service';
import { formatTimeAMPM, longDate } from '../../core/dates';
import { formatCurrency, normalizeTimeHHMM, paymentStatusLabel } from '../../core/format';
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
  protected readonly formatTime = (time: string) => formatTimeAMPM(normalizeTimeHHMM(time));
  protected readonly formatCurrency = formatCurrency;
  protected readonly paymentLabel = paymentStatusLabel;

  constructor() {
    afterNextRender(() => {
      void this.loadConfirmation();
    });
  }

  private async loadConfirmation(): Promise<void> {
    const cached = this.appointments.lastCreated();
    if (cached) {
      this.appointment.set(cached);
      return;
    }
    const bookingCode = this.appointments.getLastBookingCode();
    if (!bookingCode) return;
    try {
      const fetched = await this.appointments.getByBookingCode(bookingCode);
      this.appointment.set(fetched);
    } catch {
      // Leave empty state if unauthenticated or expired
    }
  }
}
