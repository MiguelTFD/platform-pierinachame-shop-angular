import { Injectable, inject, signal } from '@angular/core';
import { Session } from './models';
import { StorageService } from './storage.service';

const SESSION_KEY = 'pcApiSession.v1';

/**
 * Holds the active JWT session in localStorage independently from HttpClient so authInterceptor
 * can attach Authorization headers without circular dependency on AuthService.
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenService {
  private readonly storage = inject(StorageService);

  readonly session = signal<Session | null>(this.readStoredSession());

  get accessToken(): string | null {
    const current = this.session();
    if (!current) return null;
    if (this.isAccessExpired(current)) {
      if (!this.canRefreshStaff(current)) this.clear();
      return null;
    }
    return current.accessToken;
  }

  hasValidRefreshToken(session: Session | null = this.session()): boolean {
    return this.canRefreshStaff(session);
  }

  /** Always persists to localStorage so closing the tab/browser never drops the session. */
  save(session: Session): void {
    this.storage.save(SESSION_KEY, session, 'local');
    this.storage.remove(SESSION_KEY, 'session');
    this.session.set(session);
  }

  update(patch: Partial<Session>): void {
    const current = this.session();
    if (!current) return;
    const updated: Session = { ...current, ...patch };
    this.storage.save(SESSION_KEY, updated, 'local');
    this.storage.remove(SESSION_KEY, 'session');
    this.session.set(updated);
  }

  clear(): void {
    this.storage.remove(SESSION_KEY, 'session');
    this.storage.remove(SESSION_KEY, 'local');
    this.session.set(null);
  }

  refreshFromStorage(): Session | null {
    const stored = this.readStoredSession();
    this.session.set(stored);
    return stored;
  }

  private isAccessExpired(session: Session): boolean {
    return Boolean(session.expiresAt && Date.now() >= session.expiresAt);
  }

  private canRefreshStaff(session: Session | null): boolean {
    if (!session || session.kind !== 'staff' || !session.refreshToken) return false;
    return !session.refreshExpiresAt || Date.now() < session.refreshExpiresAt;
  }

  private readStoredSession(): Session | null {
    const fromLocal = this.storage.read<Session>(SESSION_KEY, 'local');
    const fromLegacySession = fromLocal ? null : this.storage.read<Session>(SESSION_KEY, 'session');
    const stored = fromLocal ?? fromLegacySession;

    if (!stored || !stored.accessToken) return null;

    if (this.isAccessExpired(stored) && !this.canRefreshStaff(stored)) {
      this.storage.remove(SESSION_KEY, 'session');
      this.storage.remove(SESSION_KEY, 'local');
      return null;
    }

    if (fromLegacySession) {
      this.storage.save(SESSION_KEY, stored, 'local');
      this.storage.remove(SESSION_KEY, 'session');
    }

    return stored;
  }
}
