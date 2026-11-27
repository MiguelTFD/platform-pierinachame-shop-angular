import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Appointment, RoleConfig, Session } from './models';
import { ProfessionalsService } from './professionals.service';
import { StorageService } from './storage.service';
import { UsersService } from './users.service';
import { ROLES } from '../data/users.data';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly SESSION_KEY = 'pcSession.v3';
  private readonly storage = inject(StorageService);
  private readonly router = inject(Router);
  private readonly users = inject(UsersService);
  private readonly professionals = inject(ProfessionalsService);

  readonly session = signal<Session | null>(this.readSession());

  readonly isAdmin = computed(() => this.session()?.role === 'admin');

  /** Linked professional profile for the signed-in user */
  readonly professional = computed(() => {
    const id = this.session()?.professionalId;
    return id ? this.professionals.getById(id) ?? null : null;
  });

  readonly displayName = computed(() => this.professional()?.name ?? this.session()?.name ?? '');

  readonly roleConfig = computed<RoleConfig | null>(() => {
    const current = this.session();
    if (!current) return null;
    const base = ROLES[current.role];
    return current.role === 'professional'
      ? { ...base, label: this.professional()?.specialty ?? base.label }
      : base;
  });

  canView(appointment: Appointment): boolean {
    const current = this.session();
    if (!current) return false;
    if (current.role === 'admin') return true;
    const myCategories = this.professional()?.categories ?? [];
    return appointment.professionalId === current.professionalId
      || (!!appointment.category && myCategories.includes(appointment.category));
  }

  login(email: string, password: string, remember: boolean): Session | null {
    const user = this.users.findByEmail(email);
    if (!user || user.password !== password) return null;

    const session: Session = {
      email: user.email,
      name: user.name,
      role: user.role,
      professionalId: user.professionalId,
    };

    this.storage.save(this.SESSION_KEY, session, remember ? 'local' : 'session');
    this.storage.remove(this.SESSION_KEY, remember ? 'session' : 'local');
    this.session.set(session);
    return session;
  }

  isLogged(): boolean {
    if (!this.session()) this.session.set(this.readSession());
    return this.session() !== null;
  }

  logout(): void {
    this.storage.remove(this.SESSION_KEY, 'session');
    this.storage.remove(this.SESSION_KEY, 'local');
    this.session.set(null);
    this.router.navigateByUrl('/login');
  }

  /** Keeps the active session synchronized if the signed-in user edits their own account. */
  syncSession(previousEmail: string, nextSession: Session): void {
    const current = this.session();
    if (!current || current.email !== previousEmail.trim().toLowerCase()) return;

    const clean: Session = { ...nextSession, email: nextSession.email.trim().toLowerCase() };
    const kind = this.storage.read<Session>(this.SESSION_KEY, 'local') ? 'local' : 'session';
    this.storage.save(this.SESSION_KEY, clean, kind);
    this.session.set(clean);
  }

  private readSession(): Session | null {
    const stored = this.storage.read<Session>(this.SESSION_KEY, 'session')
      ?? this.storage.read<Session>(this.SESSION_KEY, 'local');
    return stored && ROLES[stored.role] ? stored : null;
  }
}
