import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject, signal } from '@angular/core';

export interface ToastNotice {
  id: number;
  title: string;
  body: string;
}

const NOTICE_DURATION_MS = 8000;

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  readonly isSupported = this.isBrowser && 'Notification' in window;
  readonly permission = signal<NotificationPermission>(this.isSupported ? Notification.permission : 'denied');

  /** In-panel toast notices shown in the corner */
  readonly notices = signal<ToastNotice[]>([]);
  private counter = 0;

  async requestPermission(): Promise<void> {
    if (!this.isSupported) return;
    const result = await Notification.requestPermission();
    this.permission.set(result);
    if (result === 'granted') {
      this.show('¡Notificaciones activadas!', 'Te avisaremos cuando llegue una cita nueva.');
    }
  }

  /** Displays an in-panel toast and, when permitted, a native system notification */
  show(title: string, body: string): void {
    const id = ++this.counter;
    this.notices.update((list) => [...list, { id, title, body }]);
    setTimeout(() => this.dismiss(id), NOTICE_DURATION_MS);

    if (this.isSupported && this.permission() === 'granted') {
      try {
        new Notification(title, { body, icon: 'favicon.ico', tag: 'appointment-' + id });
      } catch {
        // Some mobile browsers require a service worker for Notification; in-panel toast remains visible.
      }
    }
  }

  dismiss(id: number): void {
    this.notices.update((list) => list.filter((notice) => notice.id !== id));
  }
}
