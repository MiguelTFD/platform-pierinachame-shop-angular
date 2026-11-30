import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, HostListener, PLATFORM_ID, afterNextRender, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AppointmentsService } from '../../core/appointments.service';
import { AuthService } from '../../core/auth.service';
import { formatTimeAMPM, shortDate } from '../../core/dates';
import { normalizeTimeHHMM } from '../../core/format';
import { NotificationsService } from '../../core/notifications.service';
import { ProductsService } from '../../core/products.service';
import { ProfessionalsService } from '../../core/professionals.service';
import { SchedulesService } from '../../core/schedules.service';
import { ServicesService } from '../../core/services.service';
import { AvatarComponent } from '../../shared/avatar/avatar.component';
import { DashboardViewComponent } from './dashboard-view/dashboard-view.component';
import { ServicesViewComponent } from './services-view/services-view.component';
import { AgendaViewComponent } from './views/agenda-view.component';
import { AppointmentsViewComponent } from './views/appointments-view.component';
import { CashRegisterViewComponent } from './views/cash-register-view.component';
import { CategoriesViewComponent } from './views/categories-view.component';
import { ClientsViewComponent } from './views/clients-view.component';
import { CommissionsViewComponent } from './views/commissions-view.component';
import { InventoryViewComponent } from './views/inventory-view.component';
import { MyServicesViewComponent } from './views/my-services-view.component';
import { ProfessionalsViewComponent } from './views/professionals-view.component';
import { ProfileViewComponent } from './views/profile-view.component';
import { ReportsViewComponent } from './views/reports-view.component';
import { ServiceCategoriesViewComponent } from './views/service-categories-view.component';
import { UsersViewComponent } from './views/users-view.component';

/** Internal studio panel with role-based navigation, API hydration, and live STOMP notifications. */
@Component({
  standalone: true,
  selector: 'app-panel',
  imports: [
    RouterLink, AvatarComponent,
    DashboardViewComponent, AgendaViewComponent, AppointmentsViewComponent, CashRegisterViewComponent,
    InventoryViewComponent, ReportsViewComponent, ServicesViewComponent, ServiceCategoriesViewComponent,
    CategoriesViewComponent, ProfessionalsViewComponent, ClientsViewComponent, UsersViewComponent,
    MyServicesViewComponent, CommissionsViewComponent, ProfileViewComponent
  ],
  host: { class: 'portal' },
  templateUrl: './panel.component.html'
})
export class PanelComponent {
  protected readonly auth = inject(AuthService);
  private readonly title = inject(Title);
  private readonly appointments = inject(AppointmentsService);
  private readonly services = inject(ServicesService);
  protected readonly professionals = inject(ProfessionalsService);
  private readonly products = inject(ProductsService);
  private readonly schedules = inject(SchedulesService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly notifications = inject(NotificationsService);

  protected readonly roleConfig = this.auth.roleConfig;
  protected readonly activeView = signal('dashboard');
  protected readonly menuOpen = signal(false);

  private readonly viewLabels = computed(() => {
    const map = new Map<string, string>();
    this.roleConfig()?.groups.forEach((group) =>
      group.items.forEach((item) => map.set(item.id, item.label)));
    return map;
  });

  protected readonly viewTitle = computed(() => this.viewLabels().get(this.activeView()) ?? 'Dashboard');

  protected readonly staffAvatarUrl = computed(() =>
    this.professionals.avatarUrlOf(this.auth.staffProfile()));

  constructor() {
    this.navigateTo('dashboard');

    const destroyRef = inject(DestroyRef);
    let unsubscribeStomp: (() => void) | undefined;

    afterNextRender(() => {
      void this.bootstrapData();

      const specialistId = this.auth.session()?.specialistId;
      const topic = this.auth.isAdmin() || !specialistId
        ? '/topic/schedules'
        : `/topic/schedules/specialist/${specialistId}`;

      unsubscribeStomp = this.schedules.subscribeTopic(topic, (event) => {
        if (event.eventType === 'BOOKED') {
          this.notifications.show(
            'Nueva solicitud de horario',
            `${event.specialistName} · ${shortDate(event.slotDate)} · ${formatTimeAMPM(normalizeTimeHHMM(event.startTime))}`,
          );
          void this.refreshAppointments();
        }
      });
    });

    destroyRef.onDestroy(() => unsubscribeStomp?.());
  }

  protected navigateTo(viewId: string): void {
    this.activeView.set(this.viewLabels().has(viewId) ? viewId : 'dashboard');
    this.title.setTitle(this.viewTitle() + ' · Pierina Chame Beauty Studio');
    this.menuOpen.set(false);
    if (this.isBrowser) window.scrollTo(0, 0);
  }

  @HostListener('window:keydown.escape')
  closeMenu(): void {
    this.menuOpen.set(false);
  }

  private async bootstrapData(): Promise<void> {
    await this.auth.loadMyStaffProfile();
    const tasks: Promise<unknown>[] = [this.services.loadAll(), this.services.loadCategories()];

    if (this.auth.isAdmin()) {
      tasks.push(
        this.professionals.loadAllStaff(),
        this.appointments.loadAll(),
        this.appointments.loadRequests(),
        this.products.loadAll(),
      );
    } else {
      tasks.push(
        this.professionals.loadPublicSpecialists(),
        this.appointments.loadMySpecialistAppointments(),
      );
    }

    await Promise.allSettled(tasks);
  }

  private async refreshAppointments(): Promise<void> {
    if (this.auth.isAdmin()) {
      await Promise.allSettled([this.appointments.loadAll(), this.appointments.loadRequests()]);
    } else {
      await this.appointments.loadMySpecialistAppointments().catch(() => undefined);
    }
  }
}
