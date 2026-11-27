import { Injectable, inject, signal } from '@angular/core';
import { Session } from './models';
import { StorageService } from './storage.service';

const SESSION_KEY = 'pcApiSession.v1';

/**
 * Holds the active JWT session independently from HttpClient so authInterceptor
 * can attach Authorization headers without circular dependency on AuthService.
 */
@Injectable({ providedIn: 'root' })
export class AuthTokenService {
  private readonly storage = inject(StorageService);

  readonly session = signal<Session | null>(this.readStoredSession());

  get accessToken(): string | null {
    const current = this.session();
    if (!current) return null;
    if (current.expiresAt && Date.now() >= current.expiresAt) {
      this.clear();
      return null;
    }
    return current.accessToken;
  }

  save(session: Session, remember: boolean): void {
    this.storage.save(SESSION_KEY, session, remember ? 'local' : 'session');
    this.storage.remove(SESSION_KEY, remember ? 'session' : 'local');
    this.session.set(session);
  }

  update(patch: Partial<Session>): void {
    const current = this.session();
    if (!current) return;
    const updated: Session = { ...current, ...patch };
    const kind = this.storage.read<Session>(SESSION_KEY, 'local') ? 'local' : 'session';
    this.storage.save(SESSION_KEY, updated, kind);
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

  private readStoredSession(): Session | null {
    const stored = this.storage.read<Session>(SESSION_KEY, 'session')
      ?? this.storage.read<Session>(SESSION_KEY, 'local');
    if (!stored || !stored.accessToken) return null;
    if (stored.expiresAt && Date.now() >= stored.expiresAt) {
      this.storage.remove(SESSION_KEY, 'session');
      this.storage.remove(SESSION_KEY, 'local');
      return null;
    }
    return stored;
  }
}
