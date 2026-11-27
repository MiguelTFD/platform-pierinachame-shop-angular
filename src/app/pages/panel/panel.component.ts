import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, HostListener, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { AppointmentsService } from '../../core/appointments.service';
import { AuthService } from '../../core/auth.service';
import { formatTimeAMPM, shortDate } from '../../core/dates';
import { NotificationsService } from '../../core/notifications.service';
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
import { UsersViewComponent } from './views/users-view.component';

/** Internal studio panel with role-based navigation and views. */
@Component({
  standalone: true,
  selector: 'app-panel',
  imports: [
    RouterLink, AvatarComponent,
    DashboardViewComponent, AgendaViewComponent, AppointmentsViewComponent, CashRegisterViewComponent,
    InventoryViewComponent, ReportsViewComponent, ServicesViewComponent, CategoriesViewComponent,
    ProfessionalsViewComponent, ClientsViewComponent, UsersViewComponent,
    MyServicesViewComponent, CommissionsViewComponent, ProfileViewComponent
  ],
  host: { class: 'portal' },
  templateUrl: './panel.component.html'
})
export class PanelComponent {
  protected readonly auth = inject(AuthService);
  private readonly title = inject(Title);
  private readonly appointments = inject(AppointmentsService);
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

  constructor() {
    this.navigateTo('dashboard');

    const unsubscribe = this.appointments.onAppointmentsAdded((added) => {
      added.filter((item) => this.auth.canView(item)).forEach((item) => {
        this.notifications.show(
          `Nueva cita: ${item.service}`,
          `${item.clientName} · ${shortDate(item.date)} · ${formatTimeAMPM(item.time)}`,
        );
      });
    });
    inject(DestroyRef).onDestroy(unsubscribe);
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
}
